# Cart Unavailable Products Design

## Goal

Keep unavailable products visible and removable in the cart while blocking checkout until they are removed.

## Data Contract

- `GET /api/cart` returns `isAvailable` for every cart item after applying scheduled auto-unpublish state.
- An item is available only when its product exists and `IsActive` is true.
- `POST /api/cart/add` rejects positive quantity changes for unavailable products but allows negative changes so buyers can remove them.

## Cart Behavior

- Unavailable items display `該商品已下架`.
- Their increase button is disabled; decrease and remove remain available.
- The checkout button initially keeps its normal label. When clicked with any unavailable item present, navigation is cancelled and the button label changes to `請先移除該商品才能結帳`.
- Removing all unavailable items restores normal checkout behavior.
- `OrderController` retains its existing server-side unavailable-product rejection.

## Verification

- Backend source tests cover the availability field and negative-quantity removal exception.
- Frontend tests cover the item warning, blocked button label, and guarded navigation.

