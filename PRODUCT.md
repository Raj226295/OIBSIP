# Product

## Platform

React and Vite web app for a restaurant QR menu and its admin workspace.

## Users

Guests scan a table QR code to browse and customize pizza orders. Restaurant staff use the admin dashboard to maintain the pizza menu and handle orders.

## Product Purpose

Tasty Bites Pizza lets guests find a pizza by style, see its ingredients and price, choose a size, crust, toppings and spice level, and carry those choices into checkout.

## Positioning

A pizza-only restaurant menu with Indian-inspired toppings and familiar Italian classics. The product is a QR-first ordering interface, not a verified restaurant catalog.

## Operating Context

Guests primarily use phones at a table. The menu and admin workspace also support tablet and desktop layouts.

## Capabilities and Constraints

The repository is a React/Vite frontend. It includes menu browsing, search, category filtering, a cart, dine-in and delivery checkout screens, admin menu/category management, order views, payments, reports and settings. Menu, cart and demo order data use browser local storage or session storage. Order and payment APIs are only called when their documented environment endpoints are configured. No backend service, database schema or credentials are present in this repository, so admin changes persist in the current browser and do not sync across devices.

## Brand Commitments

The menu uses a warm tomato red, baked cream and charcoal palette. The food offering and all active sample data are pizza-focused. Product prices and descriptions are illustrative INR examples, not verified restaurant facts.

## Product Principles

- Keep pizza styles easy to scan on a phone.
- Show size, crust, topping and spice choices before an item enters the cart.
- Make customization prices visible as they change.
- Carry selected customizations into checkout order payloads.
- Make availability and vegetarian status clear.
- Keep admin edits reflected in the customer menu using the existing browser persistence model.
