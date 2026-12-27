const categories = ['Veg Pizza', 'Non-Veg Pizza']
const vegDescriptions = [
  ['Classic Veg Pizza', 299, 'Capsicum, onion, sweet corn and mozzarella over tangy house tomato sauce.', true, 0],
  ['Margherita Pizza', 279, 'A timeless mix of tomato, mozzarella and fragrant basil.', true, 0],
  ['Farmhouse Pizza', 349, 'A generous garden topping of mushroom, capsicum, onion and corn.', true, 0],
  ['Paneer Tikka Pizza', 379, 'Tandoori paneer, red onion and peppers finished with a cooling herb drizzle.', true, 1],
  ['Cheese Burst Veg Pizza', 369, 'Classic veg toppings with a rich, molten cheese-filled crust.', true, 0],
  ['Corn & Cheese Pizza', 319, 'Sweet corn, mozzarella and a buttery cheese finish.', false, 0],
  ['Mexican Veg Pizza', 359, 'Spiced beans, jalapeños, peppers and onion with a lively salsa base.', false, 2],
  ['Italian Veg Special Pizza', 429, 'Roasted vegetables, olives and basil pesto under a four-cheese blend.', true, 0],
  ['Peri Peri Veg Pizza', 369, 'Crisp peppers, onion and smoky peri peri seasoning.', false, 2],
  ['Onion & Capsicum Pizza', 319, 'Sweet onion and crisp capsicum over a bubbling mozzarella layer.', false, 0],
  ['Garden Fresh Pizza', 349, 'A colourful mix of tomato, capsicum, onion and sweet corn.', false, 0],
  ['Double Cheese Pizza', 389, 'A generous double layer of mozzarella with a golden cheese finish.', true, 0],
  ['Achari Paneer Pizza', 399, 'Tangy achari paneer, onion and peppers with a gentle spice kick.', false, 2],
  ['Tandoori Veg Pizza', 379, 'Tandoori vegetables and paneer with a cool mint drizzle.', true, 1],
  ['Mushroom & Olive Pizza', 389, 'Earthy mushrooms, black olives and mozzarella on herbed tomato sauce.', false, 0],
]
const nonVegDescriptions = [
  ['Chicken Tikka Pizza', 399, 'Charred chicken tikka, onion and peppers with a mint yoghurt drizzle.', true, 1],
  ['BBQ Chicken Pizza', 419, 'Smoky barbecue chicken, red onion and mozzarella.', true, 1],
  ['Chicken Dominator Pizza', 469, 'A hearty mix of grilled chicken, chicken sausage and pepperoni.', true, 2],
  ['Pepperoni Pizza', 429, 'Spiced pepperoni and bubbling mozzarella on slow-cooked tomato sauce.', true, 1],
  ['Peri Peri Chicken Pizza', 409, 'Juicy peri peri chicken, sweet peppers and a bright chilli finish.', false, 2],
  ['Spicy Chicken Pizza', 409, 'Hot chicken, jalapeños and chilli oil over a smoky tomato base.', false, 3],
  ['Chicken Supreme Pizza', 449, 'Chicken tikka, sausage, onion and peppers with extra mozzarella.', true, 2],
  ['Italian Non-Veg Special Pizza', 499, 'Pepperoni, grilled chicken and Italian herbs with a rich cheese blend.', true, 1],
  ['Onion Chicken Pizza', 419, 'Grilled chicken, sweet onion and mozzarella with a smoky finish.', false, 1],
  ['Chicken Sausage Pizza', 429, 'Juicy chicken sausage, peppers and a rich tomato base.', false, 1],
  ['Tandoori Chicken Pizza', 449, 'Tandoori chicken, red onion and mint with a creamy cheese finish.', true, 2],
  ['Meat Lovers Pizza', 499, 'Pepperoni, chicken sausage and grilled chicken on a hearty cheese base.', true, 2],
  ['Chicken & Cheese Pizza', 429, 'Tender chicken and extra mozzarella baked until golden.', false, 0],
  ['Smoky Pepper Chicken Pizza', 459, 'Smoky chicken, roasted peppers and a lively chilli seasoning.', false, 2],
]
const imageSet = ['photo-1579751626657-72bc17010498','photo-1513104890138-7c749659a591','photo-1571407970349-bc81e7e96d47','photo-1574071318508-1cdbab80d002','photo-1593560708920-61dd98c46a4e','photo-1548365328-8b849e6f5f3f','photo-1604382355076-af4b0eb60143','photo-1590947132387-155cc02f3212','photo-1571407970349-bc81e7e96d47','photo-1548365328-8b849e6f5f3f','photo-1604382355076-af4b0eb60143','photo-1590947132387-155cc02f3212','photo-1604382354936-07c5d9983bd3','photo-1541745537411-b8046dc6d66c','photo-1574071318508-1cdbab80d002','photo-1513104890138-7c749659a591','photo-1574071318508-1cdbab80d002','photo-1593560708920-61dd98c46a4e','photo-1604382354936-07c5d9983bd3','photo-1541745537411-b8046dc6d66c','photo-1548365328-8b849e6f5f3f','photo-1604382355076-af4b0eb60143','photo-1571407970349-bc81e7e96d47','photo-1579751626657-72bc17010498','photo-1513104890138-7c749659a591','photo-1574071318508-1cdbab80d002','photo-1593560708920-61dd98c46a4e','photo-1565299624946-b28f40a0ae38','photo-1604068549290-dea0e4a305ca']
export const pizzaCategories = categories.map((name, index) => ({ name, iconName: 'Pizza', description: index === 0 ? 'Freshly baked vegetarian favourites.' : 'Bold, satisfying chicken and meat pizzas.', active: true, displayOrder: index + 1 }))
const rows = [...vegDescriptions.map(([name, price, description, featured, spice]) => [name, categories[0], price, true, description, featured, spice]), ...nonVegDescriptions.map(([name, price, description, featured, spice]) => [name, categories[1], price, false, description, featured, spice])]
export const pizzaProducts = rows.map(([name, category, price, veg, description, featured, spice], index) => ({ id: `pizza-${index + 1}`, name, category, price, basePrice: price, description, detailDescription: description, image: imageSet[index % imageSet.length], gallery: [0, 1, 2].map((offset) => imageSet[(index + offset) % imageSet.length]), active: true, available: true, featured, popular: featured, tag: featured ? 'Bestseller' : '', veg, spiceLevel: spice, created: 100 - index, rating: 4.5 + (index % 5) * 0.1, reviewCount: 34 + index * 7, sizes: { Regular: 0, Medium: 100, Large: 200 }, crusts: { 'Thin Crust': 0, 'Classic Hand Tossed': 0, 'Pan Pizza': 30, 'Cheese Burst': 80, 'Wheat Crust': 40 }, extraToppings: { 'Extra Cheese': 45, Jalapeños: 35, Olives: 35, Capsicum: 25, Onion: 20, Corn: 25, Mushroom: 35, Paneer: 50, Chicken: 60 }, imageAlt: `${name} with fresh pizza toppings` }))
const legacyPizzaCategories = new Set(['Pizza', 'Veg Pizza', 'Classic Veg Pizza', 'Premium Veg Pizza', 'Cheese Burst Pizza', 'Paneer Pizza', 'Farmhouse Pizza', 'Italian Special Pizza', 'Non-Veg Pizza', 'Chicken Special Pizza', 'BBQ Pizza', 'Spicy Pizza', 'Signature Special Pizza', 'Mini Pizza'])
export const migratePizzaProducts = (saved) => {
  const seeds = new Set(pizzaProducts.map((product) => product.id))
  const custom = (Array.isArray(saved) ? saved : []).filter((product) => !seeds.has(product.id) && !/^pizza-\d+$/.test(String(product.id)) && legacyPizzaCategories.has(product.category))
    .map((product) => ({ ...product, category: product.veg === false ? categories[1] : categories[0], veg: product.veg !== false }))
  return [...pizzaProducts, ...custom]
}
export const pizzaCategoryNames = categories
