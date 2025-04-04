import { db } from '../server/db';
import { users, companies } from '../shared/schema';
import { scrypt, randomBytes } from 'crypto';
import { promisify } from 'util';
import { generateUniqueId } from '../server/storage';

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function seed() {
  console.log('🌱 Seeding database...');
  
  // Create default company with unique ID
  const [defaultCompany] = await db.insert(companies)
    .values({
      uniqueId: generateUniqueId(),
      name: "Demo Company",
      description: "A demo company for Buybill",
      industry: "Technology",
      website: "https://demo-company.com",
      phone: "555-123-4567",
      address: "123 Main St",
      city: "San Francisco",
      state: "CA",
      zipCode: "94105",
      country: "USA",
      logo: null
    })
    .returning()
    .catch(error => {
      console.error('Failed to create company:', error);
      return [];
    });
    
  if (!defaultCompany) {
    console.error('Failed to create default company');
    return;
  }
  
  console.log('✅ Created default company:', defaultCompany.name);
  
  // Create admin user
  const hashedPassword = await hashPassword('adminpass');
  await db.insert(users)
    .values({
      username: "admin",
      password: hashedPassword,
      firstName: "John",
      lastName: "Doe",
      email: "admin@demo-company.com",
      role: "administrator",
      companyId: defaultCompany.id
    })
    .returning()
    .then(([user]) => {
      console.log('✅ Created admin user:', user.username);
    })
    .catch(error => {
      console.error('Failed to create admin user:', error);
    });
    
  console.log('✅ Database seeding complete');
}

seed()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    process.exit(0);
  });