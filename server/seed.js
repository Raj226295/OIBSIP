import bcrypt from 'bcryptjs'
import { pizzaCategories, pizzaProducts } from '../src/menuData.js'
import { Admin, Category, Product, Table } from './models.js'

export async function seedDatabase() {
  for (const [index, category] of pizzaCategories.entries()) {
    await Category.updateOne({ name: category.name }, { $setOnInsert: { ...category, displayOrder: index + 1 } }, { upsert: true })
  }
  const count = await Product.countDocuments()
  if (count === 0) {
    await Product.insertMany(pizzaProducts.map((product, index) => ({ ...product, seedKey: product.id, legacyNumericId: index + 1 })))
  }
  if (await Table.countDocuments() === 0) {
    const seats = [2, 4, 4, 2, 6, 4, 4, 2, 4, 6, 2, 4]
    const statuses = ['Available', 'Occupied', 'Occupied', 'Available', 'Occupied', 'Cleaning']
    await Table.insertMany(seats.map((capacity, index) => ({ number: `T${index + 1}`, seats: capacity, status: statuses[index % statuses.length] })))
  }
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  if (email && password) {
    const existing = await Admin.findOne({ email })
    if (!existing) await Admin.create({ email, passwordHash: await bcrypt.hash(password, 12), name: process.env.ADMIN_NAME || 'Restaurant Admin' })
  }
}
