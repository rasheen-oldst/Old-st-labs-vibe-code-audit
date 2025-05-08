import type { Express, Request, Response } from "express";
import { z } from "zod";
import { carbonEmissions, insertCarbonEmissionsSchema, carbonEmissionsFormSchema, CarbonEmissions } from "@shared/schema";
import { eq, and, asc, desc } from "drizzle-orm";
import { PgDatabase } from "drizzle-orm/pg-core";
import * as schema from "@shared/schema";

// Constants for emission factors (these would ideally be sourced from a standard database)
const EMISSION_FACTORS = {
  // Scope 1 emission factors
  DIESEL_LITER: 2.68, // kg CO2e per liter
  PETROL_LITER: 2.31, // kg CO2e per liter
  NATURAL_GAS_KWH: 0.18, // kg CO2e per kWh
  LPG_KG: 2.94, // kg CO2e per kg
  REFRIGERANT_R410A_KG: 2088, // kg CO2e per kg (high GWP)
  
  // Scope 2 emission factors
  ELECTRICITY_KWH: 0.233, // kg CO2e per kWh (grid average, varies by country)
};

/**
 * Calculate scope 1 emissions based on input values
 * @param data Input values for carbon emissions
 * @returns Scope 1 emissions in tonnes CO2e
 */
function calculateScope1Emissions(data: any): number {
  let totalScope1 = 0;
  
  // Vehicle fuel emissions
  if (data.vehicleFuelDiesel) {
    totalScope1 += data.vehicleFuelDiesel * EMISSION_FACTORS.DIESEL_LITER;
  }
  
  if (data.vehicleFuelPetrol) {
    totalScope1 += data.vehicleFuelPetrol * EMISSION_FACTORS.PETROL_LITER;
  }
  
  // Stationary combustion emissions
  if (data.naturalGas) {
    totalScope1 += data.naturalGas * EMISSION_FACTORS.NATURAL_GAS_KWH;
  }
  
  // Other scope 1 emissions
  if (data.lpgConsumption) {
    totalScope1 += data.lpgConsumption * EMISSION_FACTORS.LPG_KG;
  }
  
  if (data.refrigerantLeakage) {
    totalScope1 += data.refrigerantLeakage * EMISSION_FACTORS.REFRIGERANT_R410A_KG;
  }
  
  // Convert from kg to tonnes
  return totalScope1 / 1000;
}

/**
 * Calculate scope 2 emissions based on input values
 * @param data Input values for carbon emissions
 * @returns Scope 2 emissions in tonnes CO2e
 */
function calculateScope2Emissions(data: any): number {
  let totalScope2 = 0;
  
  // Electricity consumption emissions
  if (data.electricityConsumption) {
    totalScope2 += data.electricityConsumption * EMISSION_FACTORS.ELECTRICITY_KWH;
  }
  
  // Convert from kg to tonnes
  return totalScope2 / 1000;
}

export function setupCarbonEmissionsRoutes(app: Express, db: PgDatabase<any>) {
  /**
   * Get all carbon emissions entries for a company
   * GET /api/carbon-emissions
   */
  app.get("/api/carbon-emissions", async (req: Request, res: Response) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(400).json({ message: "Company ID not found" });
      }
      
      // Optional query parameters for filtering
      const year = req.query.year ? parseInt(req.query.year as string) : undefined;
      const month = req.query.month ? parseInt(req.query.month as string) : undefined;
      
      // Build the base query conditions
      const conditions = [eq(carbonEmissions.companyId, companyId)];
      
      // Add filters if provided
      if (year !== undefined) {
        conditions.push(eq(carbonEmissions.year, year));
      }
      
      if (month !== undefined) {
        conditions.push(eq(carbonEmissions.month, month));
      }
      
      // Execute query with all conditions and sorting
      const result = await db
        .select()
        .from(carbonEmissions)
        .where(and(...conditions))
        .orderBy(desc(carbonEmissions.year), desc(carbonEmissions.month));
        
      res.json(result);
    } catch (error) {
      console.error("Error fetching carbon emissions:", error);
      res.status(500).json({ message: "Failed to fetch carbon emissions data" });
    }
  });
  
  /**
   * Get a summary of carbon emissions for a company
   * GET /api/carbon-emissions/summary
   */
  app.get("/api/carbon-emissions/summary", async (req: Request, res: Response) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(400).json({ message: "Company ID not found" });
      }
      
      // Get current year and optional year filter
      const currentYear = new Date().getFullYear();
      const year = req.query.year ? parseInt(req.query.year as string) : currentYear;
      
      // Fetch all emissions data for the specified year
      const emissionsData = await db
        .select()
        .from(carbonEmissions)
        .where(
          and(
            eq(carbonEmissions.companyId, companyId),
            eq(carbonEmissions.year, year)
          )
        )
        .orderBy(asc(carbonEmissions.month));
      
      // Calculate totals
      let totalScope1 = 0;
      let totalScope2 = 0;
      let totalScope3 = 0;
      let totalEmissions = 0;
      
      // Monthly breakdown
      const monthlyData = Array(12).fill(null).map((_, index) => ({
        month: index + 1,
        scope1: 0,
        scope2: 0,
        scope3: 0,
        total: 0
      }));
      
      // Populate monthly data and totals
      emissionsData.forEach((entry: CarbonEmissions) => {
        totalScope1 += Number(entry.scope1Emissions || 0);
        totalScope2 += Number(entry.scope2Emissions || 0);
        totalScope3 += Number(entry.scope3Emissions || 0);
        totalEmissions += Number(entry.totalEmissions || 0);
        
        // Update monthly breakdown
        if (entry.month >= 1 && entry.month <= 12) {
          const monthIndex = entry.month - 1;
          monthlyData[monthIndex].scope1 += Number(entry.scope1Emissions || 0);
          monthlyData[monthIndex].scope2 += Number(entry.scope2Emissions || 0);
          monthlyData[monthIndex].scope3 += Number(entry.scope3Emissions || 0);
          monthlyData[monthIndex].total += Number(entry.totalEmissions || 0);
        }
      });
      
      res.json({
        year,
        totalScope1,
        totalScope2,
        totalScope3,
        totalEmissions,
        monthlyData
      });
    } catch (error) {
      console.error("Error fetching carbon emissions summary:", error);
      res.status(500).json({ message: "Failed to fetch carbon emissions summary data" });
    }
  });
  
  /**
   * Create a new carbon emissions entry
   * POST /api/carbon-emissions
   */
  app.post("/api/carbon-emissions", async (req: Request, res: Response) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      // Validate input using the form schema (no companyId required)
      const validatedData = carbonEmissionsFormSchema.parse(req.body);
      
      // Set companyId from authenticated user
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(400).json({ message: "Company ID not found" });
      }
      
      // Calculate emissions based on input data
      const scope1Emissions = calculateScope1Emissions(validatedData);
      const scope2Emissions = calculateScope2Emissions(validatedData);
      const scope3Emissions = 0; // Not calculated yet, placeholder for future
      const totalEmissions = scope1Emissions + scope2Emissions + scope3Emissions;
      
      // Prepare data for insertion with companyId added
      const insertData = {
        ...validatedData,
        companyId,
        scope1Emissions,
        scope2Emissions,
        scope3Emissions,
        totalEmissions,
        createdBy: req.user?.id,
        updatedBy: req.user?.id
      };
      
      // Insert data into database
      const [result] = await db
        .insert(carbonEmissions)
        .values([insertData])
        .returning();
      
      res.status(201).json(result);
    } catch (error) {
      console.error("Error creating carbon emissions entry:", error);
      
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors 
        });
      }
      
      res.status(500).json({ message: "Failed to save carbon emissions data" });
    }
  });
  
  /**
   * Update an existing carbon emissions entry
   * PUT /api/carbon-emissions/:id
   */
  app.put("/api/carbon-emissions/:id", async (req: Request, res: Response) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid ID" });
      }
      
      // Validate input using zod schema
      const validatedData = insertCarbonEmissionsSchema.parse(req.body);
      
      // Ensure the user can only update entries for their own company
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(400).json({ message: "Company ID not found" });
      }
      
      // Get existing entry to check ownership
      const [existingEntry] = await db
        .select()
        .from(carbonEmissions)
        .where(eq(carbonEmissions.id, id));
      
      if (!existingEntry) {
        return res.status(404).json({ message: "Carbon emissions entry not found" });
      }
      
      if (existingEntry.companyId !== companyId) {
        return res.status(403).json({ message: "Forbidden: Cannot update entries for other companies" });
      }
      
      // Calculate emissions based on input data
      const scope1Emissions = calculateScope1Emissions(validatedData);
      const scope2Emissions = calculateScope2Emissions(validatedData);
      const scope3Emissions = 0; // Not calculated yet
      const totalEmissions = scope1Emissions + scope2Emissions + scope3Emissions;
      
      // Prepare data for update
      const updateData = {
        ...validatedData,
        scope1Emissions,
        scope2Emissions,
        scope3Emissions,
        totalEmissions,
        updatedBy: req.user?.id,
        updatedAt: new Date()
      };
      
      // Update the database entry
      const [result] = await db
        .update(carbonEmissions)
        .set(updateData)
        .where(eq(carbonEmissions.id, id))
        .returning();
      
      res.json(result);
    } catch (error) {
      console.error("Error updating carbon emissions entry:", error);
      
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors 
        });
      }
      
      res.status(500).json({ message: "Failed to update carbon emissions data" });
    }
  });
  
  /**
   * Delete a carbon emissions entry
   * DELETE /api/carbon-emissions/:id
   */
  app.delete("/api/carbon-emissions/:id", async (req: Request, res: Response) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid ID" });
      }
      
      // Ensure the user can only delete entries for their own company
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(400).json({ message: "Company ID not found" });
      }
      
      // Get existing entry to check ownership
      const [existingEntry] = await db
        .select()
        .from(carbonEmissions)
        .where(eq(carbonEmissions.id, id));
      
      if (!existingEntry) {
        return res.status(404).json({ message: "Carbon emissions entry not found" });
      }
      
      if (existingEntry.companyId !== companyId) {
        return res.status(403).json({ message: "Forbidden: Cannot delete entries for other companies" });
      }
      
      // Delete the entry
      await db
        .delete(carbonEmissions)
        .where(eq(carbonEmissions.id, id));
      
      res.json({ message: "Carbon emissions entry deleted successfully" });
    } catch (error) {
      console.error("Error deleting carbon emissions entry:", error);
      res.status(500).json({ message: "Failed to delete carbon emissions data" });
    }
  });
}