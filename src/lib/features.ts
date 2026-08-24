/**
 * Site-wide feature flags.
 *
 * SHOP_ENABLED — when false the storefront is hidden from the public site:
 * the nav/footer link and cart button disappear, /shop returns 404, and the
 * route is dropped from the sitemap, llms.txt and robots allow-list.
 * The shop code and product data stay in the repo — flip this to `true` to
 * bring it all back.
 */
export const SHOP_ENABLED: boolean = false;
