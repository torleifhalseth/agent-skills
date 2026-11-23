# JSON-LD examples

These are complete starting templates, not production records. Replace example
names, dates, prices, addresses, identifiers, image URLs, and other values with
facts from the actual page. Mark up visible content only; keep structured data in
sync with the page and its current source data. The `example.com` image, ticket,
and page URLs are placeholders and are not intended to resolve.

| File | Google feature targeted | Google guides | Schema.org vocabulary references |
| --- | --- | --- | --- |
| [`article.json`](article.json) | Article (BlogPosting) structured data; the graph also demonstrates Organization, WebSite, and BreadcrumbList entities | [Article](https://developers.google.com/search/docs/appearance/structured-data/article), [Organization](https://developers.google.com/search/docs/appearance/structured-data/organization), [Site names / WebSite](https://developers.google.com/search/docs/appearance/site-names), [Breadcrumb](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb) | [BlogPosting](https://schema.org/BlogPosting), [Organization](https://schema.org/Organization), [WebSite](https://schema.org/WebSite), [Person](https://schema.org/Person), [BreadcrumbList](https://schema.org/BreadcrumbList), [ListItem](https://schema.org/ListItem) |
| [`product.json`](product.json) | Product merchant listing with an Offer, GTIN, shipping details, and a product-specific return policy | [Merchant listing](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing), [Merchant return policy](https://developers.google.com/search/docs/appearance/structured-data/return-policy) | [Product](https://schema.org/Product), [Offer](https://schema.org/Offer), [Brand](https://schema.org/Brand), [OfferShippingDetails](https://schema.org/OfferShippingDetails), [DefinedRegion](https://schema.org/DefinedRegion), [MonetaryAmount](https://schema.org/MonetaryAmount), [ShippingDeliveryTime](https://schema.org/ShippingDeliveryTime), [QuantitativeValue](https://schema.org/QuantitativeValue), [MerchantReturnPolicy](https://schema.org/MerchantReturnPolicy) |
| [`local-business.json`](local-business.json) | Local Business (Restaurant subtype) details for a physical location | [Local business](https://developers.google.com/search/docs/appearance/structured-data/local-business) | [Restaurant](https://schema.org/Restaurant), [PostalAddress](https://schema.org/PostalAddress), [GeoCoordinates](https://schema.org/GeoCoordinates), [OpeningHoursSpecification](https://schema.org/OpeningHoursSpecification) |
| [`event.json`](event.json) | Event rich-result data for a publicly bookable physical event | [Event](https://developers.google.com/search/docs/appearance/structured-data/event) | [Event](https://schema.org/Event), [Place](https://schema.org/Place), [PostalAddress](https://schema.org/PostalAddress), [Offer](https://schema.org/Offer), [Organization](https://schema.org/Organization), [PerformingGroup](https://schema.org/PerformingGroup) |

The article graph includes WebSite and Organization nodes because it is a
teaching example of linking related entities. In production, Google recommends
WebSite site-name markup on the domain or subdomain home page only, and
Organization information on the home page or one page about the organization;
avoid copying those full nodes onto every article page. Reuse canonical `@id`
references where appropriate. Google's Event feature guide currently lists
supported regions and languages that do not include Norway, so the Norwegian
event is a schema.org example and must not be presented as guaranteed Google
Event rich-result eligibility.

Property and value choices were checked against the linked Google feature
guides and schema.org definitions for the relevant types. In the product
example, the product-level return policy represents an explicit product-specific
policy; use an Organization-level policy for a merchant-wide standard policy,
and use an Offer-level policy only to override that standard or when no standard
policy exists. The GTIN is a 13-digit example with a valid check digit, but it
must be replaced with the product's actual assigned identifier.
