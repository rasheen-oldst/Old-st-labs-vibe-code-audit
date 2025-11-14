import { Client } from "@replit/object-storage";

/**
 * Initialize the App Storage bucket by creating a test file
 * This automatically creates the bucket if it doesn't exist
 */
export async function initializeAppStorage() {
  const bucketName = process.env.PRIVATE_OBJECT_DIR || "";
  
  if (!bucketName) {
    console.warn("⚠️  PRIVATE_OBJECT_DIR not set - App Storage will not be initialized");
    return;
  }

  try {
    const client = new Client();
    
    // Create a simple test file to initialize the bucket
    const testFilePath = ".buybill-init";
    await client.uploadFromText(testFilePath, JSON.stringify({
      initialized: new Date().toISOString(),
      bucket: bucketName,
      purpose: "Buybill App Storage initialization marker"
    }));
    
    console.log(`✅ App Storage bucket initialized: ${bucketName}`);
  } catch (error) {
    console.error("❌ Failed to initialize App Storage:", error);
    throw error;
  }
}
