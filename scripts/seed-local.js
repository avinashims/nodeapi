/**
 * Local seed: categories, products, users, dummy orders.
 * Requires DATABASE_URL in .env and MySQL running.
 *
 * Usage: npm run db:seed
 */
require("dotenv").config();

const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

const CUSTOMER_EMAIL = "customer@local.test";
const ADMIN_EMAIL = "admin@local.test";
const DEFAULT_PASSWORD = "Password123!";

async function upsertUser({ name, email, role }) {
  const password = await bcrypt.hash(DEFAULT_PASSWORD, 10);
  return prisma.user.upsert({
    where: { email },
    update: { name, role },
    create: { name, email, password, role },
  });
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing. Add it to .env");
  }

  console.log("Seeding local database...");

  const admin = await upsertUser({
    name: "Local Admin",
    email: ADMIN_EMAIL,
    role: "ADMIN",
  });

  const customer = await upsertUser({
    name: "Local Customer",
    email: CUSTOMER_EMAIL,
    role: "CUSTOMER",
  });

  const categories = await Promise.all(
    ["Electronics", "Clothing", "Home"].map((name) =>
      prisma.category.upsert({
        where: { name },
        update: {},
        create: { name },
      })
    )
  );

  const [electronics, clothing] = categories;

  const productDefs = [
    {
      name: "Wireless Mouse",
      description: "Ergonomic wireless mouse for daily use.",
      price: "899.00",
      stock: 50,
      categoryId: electronics.id,
    },
    {
      name: "USB-C Hub",
      description: "7-in-1 USB-C hub with HDMI.",
      price: "2499.00",
      stock: 30,
      categoryId: electronics.id,
    },
    {
      name: "Cotton T-Shirt",
      description: "Soft cotton tee, unisex fit.",
      price: "599.00",
      stock: 100,
      categoryId: clothing.id,
    },
    {
      name: "Running Shoes",
      description: "Lightweight shoes for jogging.",
      price: "3299.00",
      stock: 25,
      categoryId: clothing.id,
    },
    {
      name: "Desk Lamp",
      description: "LED desk lamp with adjustable brightness.",
      price: "1299.00",
      stock: 40,
      categoryId: categories[2].id,
    },
  ];

  const products = [];
  for (const def of productDefs) {
    const existing = await prisma.product.findFirst({
      where: { name: def.name },
    });
    if (existing) {
      products.push(
        await prisma.product.update({
          where: { id: existing.id },
          data: def,
        })
      );
    } else {
      products.push(await prisma.product.create({ data: def }));
    }
  }

  const existingOrders = await prisma.order.count({
    where: { userId: customer.id },
  });

  if (existingOrders === 0) {
    const [mouse, hub, shirt] = products;

    await prisma.order.create({
      data: {
        userId: customer.id,
        status: "DELIVERED",
        paymentStatus: "PAID",
        paymentMethod: "RAZORPAY",
        total: "3398.00",
        shippingAddress: "12 MG Road",
        shippingCity: "Bengaluru",
        shippingState: "Karnataka",
        shippingZip: "560001",
        shippingPhone: "9876543210",
        orderItems: {
          create: [
            { productId: mouse.id, quantity: 1, price: mouse.price },
            { productId: hub.id, quantity: 1, price: hub.price },
          ],
        },
      },
    });

    await prisma.order.create({
      data: {
        userId: customer.id,
        status: "SHIPPED",
        paymentStatus: "PAID",
        paymentMethod: "COD",
        total: "599.00",
        shippingAddress: "45 Park Street",
        shippingCity: "Kolkata",
        shippingState: "West Bengal",
        shippingZip: "700016",
        shippingPhone: "9123456780",
        orderItems: {
          create: [{ productId: shirt.id, quantity: 1, price: shirt.price }],
        },
      },
    });

    await prisma.order.create({
      data: {
        userId: customer.id,
        status: "PENDING",
        paymentStatus: "PENDING",
        paymentMethod: "RAZORPAY",
        total: "1299.00",
        shippingAddress: "88 Residency Road",
        shippingCity: "Bengaluru",
        shippingState: "Karnataka",
        shippingZip: "560025",
        shippingPhone: "9988776655",
        orderItems: {
          create: [
            {
              productId: products[4].id,
              quantity: 1,
              price: products[4].price,
            },
          ],
        },
      },
    });

    console.log("Created 3 dummy orders for customer.");
  } else {
    console.log(`Skipped orders (${existingOrders} already exist for customer).`);
  }

  console.log("");
  console.log("Seed complete.");
  console.log("--- Login (Postman / frontend) ---");
  console.log(`Admin:    ${ADMIN_EMAIL} / ${DEFAULT_PASSWORD}`);
  console.log(`Customer: ${CUSTOMER_EMAIL} / ${DEFAULT_PASSWORD}`);
  console.log(`Products: ${products.length}`);
  console.log(`Admin id: ${admin.id}, Customer id: ${customer.id}`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err.message);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
