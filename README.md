# Quantora

A browser-native Monte Carlo Greeks calculator and product concept built around the core idea of using algorithmic differentiation to compute sensitivities with less friction than finite differences.

## Overview

Quantora is a local-first option pricing and Greeks experience designed to run fully in the browser with no account or backend. It transforms the underlying theory into a product users can actually open, test, and explore immediately. Supported browsers can also install it as a private offline-ready app.

## Run locally

```bash
cd /workspaces/montecarlo
python3 -m http.server 8000
```

Then open http://localhost:8000

## Publish with GitHub Pages

This repository is already a static site. In GitHub, open **Settings → Pages**, choose **Deploy from a branch**, select `main` and the `/ (root)` folder, then save. GitHub Pages will serve `index.html` directly; no build command or environment variables are required.

The install prompt and service worker require HTTPS in production. GitHub Pages provides that automatically.

## Stack

- Static HTML/CSS/JavaScript
- Client-side Monte Carlo pricing
- Black-Scholes benchmark comparison
- Scenario comparison chart
- Installable offline app shell
- No backend or environment variables required
