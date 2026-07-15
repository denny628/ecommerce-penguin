# Storefront Compact Corner Radii Design

## Goal

Unify the requested storefront surfaces on mobile and desktop with compact corner radii.

## Scope

- Product cards use an `8px` corner radius.
- Product card images use a `6px` corner radius.
- Product detail page mobile and desktop image frames use a `6px` corner radius.
- Product detail information panel uses an `8px` corner radius.
- Checkout recipient/contact, shipping method, and pending checkout list containers use an `8px` corner radius.
- Checkout item cards remain `8px`; checkout item images remain `6px`.

## Approach

Keep the existing Tailwind class structure and change only the corner-radius utilities on the named surfaces. Reuse `CHECKOUT_CARD_CLASS` for the checkout outer cards so the recipient/contact and pending checkout list stay aligned, while updating the nested shipping method section separately.

## Verification

Add source-level regression assertions for every named mobile and desktop surface, run the focused Node tests, then run the frontend build.
