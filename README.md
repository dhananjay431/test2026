# Dashdark X

A dark analytics dashboard template built with [Hummingbird UI](https://hummingbirdui.com) and Tailwind CSS v4. Plain HTML pages, powered by Vite.

## Features

- **Analytics dashboard:** stat cards, revenue/expenses chart, profit and sessions charts, users by device, recent orders with row selection, and users by country on a dotted world map
- **Sign In / Sign Up** pages
- Collapsible sidebar (icon rail on large screens, drawer on small ones)
- Dark only, fully responsive
- Charts by [ECharts](https://echarts.apache.org), icons by [Font Awesome Free](https://fontawesome.com) (CC BY 4.0)

## Quick start

```bash
pnpm install
pnpm dev      # http://localhost:3000
pnpm build    # static site in dist/ (opens straight from disk)
pnpm zip      # release/dashdarkx-v<version>.zip
```

## Structure

```
index.html, signin.html, signup.html   pages (Handlebars, rendered at build time)
src/partials/                          layout, sidebar, icons, shared pieces
src/data/site.json                     navigation, stats, orders, countries, ...
src/css/style.css                      theme: Hummingbird theme + component variables
src/js/main.js                         sidebar collapse, password toggle
src/js/dashboard.js                    charts, date pickers, order selection
public/image/                          logo, avatar, world map
```

## Customizing

Colors, surfaces, text, borders and the control scale are variables at the top of `src/css/style.css`. Change `--color-primary` and every button, badge, chart and active state follows. Component looks (`.btn`, `.card`, `.badge`, `.table`, ...) are set through Hummingbird's component variables in the same file.

## Credits

Design by BRIX Templates · Made with ♥ by [ThemeWagon](https://themewagon.com)
"# test2026" 
