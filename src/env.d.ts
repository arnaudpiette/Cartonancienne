/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    sitePromise?: Promise<import('./lib/site').SiteData>;
  }
}
