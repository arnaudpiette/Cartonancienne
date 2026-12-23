import { test, expect } from '@playwright/test';

test('Recovered mobile navigation works at both mobile widths and respects the desktop breakpoint', async ({ page }) => {
  for (const width of [375, 390, 760]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    const toggle = page.locator('.menu-toggle');
    await expect(toggle).toBeVisible();
    const box = await toggle.boundingBox(); expect(box!.width).toBeGreaterThanOrEqual(48); expect(box!.height).toBeGreaterThanOrEqual(48);
    await toggle.focus(); await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#mobile-menu')).toBeVisible();
    await expect(page.locator('body')).toHaveClass(/menu-open/);
    const links = page.locator('#mobile-menu a');
    await expect(links.first()).toBeFocused();
    await page.keyboard.press('Shift+Tab'); await expect(links.last()).toBeFocused();
    await page.keyboard.press('Tab'); await expect(links.first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(toggle).toBeFocused(); await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Space'); await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('navigation', { name: 'Navigation mobile' }).getByRole('link', { name: 'Tarot', exact: true }).click();
    await page.waitForURL('**/tarot');
    await expect(page.locator('#mobile-menu')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 761, height: 844 }); await page.goto('/');
  await expect(page.locator('.menu-toggle')).toBeHidden();
  await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('Local fonts, Séverine’s pictos and corrected home texts', async ({ page }) => {
  const externalFonts: string[] = [];
  page.on('request', request => { if (/fonts\.googleapis|fonts\.gstatic/.test(request.url())) externalFonts.push(request.url()); });
  await page.goto('/'); await page.evaluate(() => document.fonts.ready);
  expect(await page.locator('.hero h1').evaluate(element => getComputedStyle(element).fontFamily)).toContain('Bodoni');
  await expect(page.locator('.site-header .logo-signature')).toHaveText('Séverine Piette');
  await expect(page.locator('.footer-lockup .logo-signature')).toHaveText('Séverine Piette');
  await expect(page.locator('.footer-lockup .logo-signature')).toHaveCSS('text-transform', 'none');
  await expect(page.locator('#atelier-caption')).toContainText('Mon atelier');
  expect(externalFonts).toEqual([]);
  await expect(page.getByText(/Gloria|fiche à fournir/)).toHaveCount(0);
  await expect(page.getByText('Je collectionne les signes')).toHaveCount(0);
  await expect(page.locator('.about-quote')).toContainText('Nous avons tous le pouvoir de changer notre réalité');
  await expect(page.getByRole('heading', { name: 'Oeuf Phoenix', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Plateau poulpe', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Carte de vœux', exact: true })).toBeVisible();
  // Les anciens ornements (illustrations qui ne sont pas de Séverine) ont disparu.
  const sources = await page.locator('main img').evaluateAll((images) => images.map((image) => (image as HTMLImageElement).currentSrc || (image as HTMLImageElement).src));
  expect(sources.some((source) => /ornaments|cartonancienne-(pierre|papier)/.test(source))).toBe(false);
});

test('Homepage family panels use the three charcoal pictos', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const panels = page.locator('.split-links > a');
  await expect(panels).toHaveCount(3);
  await expect(panels.nth(0)).toHaveAttribute('href', '/tarot');
  await expect(panels.nth(0).locator('h2')).toHaveText('Tarot');
  await expect(panels.nth(1)).toHaveAttribute('href', '/illustrations');
  await expect(panels.nth(1).locator('h2')).toHaveText('Illustration');
  await expect(panels.nth(2).locator('h2')).toHaveText('Ateliers');
  await expect(panels.nth(0).locator('img')).toHaveAttribute('src', /ange/);
  await expect(panels.nth(1).locator('img')).toHaveAttribute('src', /moleskine/);
  await expect(panels.nth(2).locator('img')).toHaveAttribute('src', /cristaux/);
  const titleStyles = await panels.locator('h2').evaluateAll((titles) => titles.map((title) => {
    const style = getComputedStyle(title);
    return [style.fontFamily, style.fontSize, style.fontWeight, style.lineHeight];
  }));
  expect(titleStyles[1]).toEqual(titleStyles[0]);
  expect(titleStyles[2]).toEqual(titleStyles[0]);
  await page.setViewportSize({ width: 375, height: 812 });
  const ctaFits = await panels.evaluateAll((elements) => elements.every((panel) => {
    const cta = panel.querySelector('b');
    return cta !== null && cta.getBoundingClientRect().bottom <= panel.getBoundingClientRect().bottom + 1;
  }));
  expect(ctaFits).toBe(true);
});

test('Workshop, illustration, press, ceramic and contact pages follow Séverine’s feedback', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/ateliers');
  await expect(page.locator('main details')).toHaveCount(0);
  await expect(page.locator('.workshop-action-ornament')).toHaveCount(0);
  const cards = page.locator('.workshop-card');
  await expect(cards).toHaveCount(4);
  await expect(cards.nth(1)).toContainText('Initiation à différentes techniques de décoration sur céramique');
  await cards.nth(0).locator('.workshop-open').click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('img').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  await page.goto('/illustrations');
  await expect(page.locator('main h1')).toHaveText('Illustration');
  await expect(page.locator('#derniers-projets')).toContainText('Panorama 20');
  await expect(page.locator('#oeuvres-choisies figure').first()).toBeVisible();
  await expect(page.locator('#portfolio')).toContainText(/Télécharger le portfolio PDF/i);

  await page.goto('/presse');
  await expect(page.locator('.presse-title-ornament')).toBeVisible();
  await expect(page.getByText('JT de la RTBF, le 26/01/2024')).toBeVisible();
  await expect(page.getByText('Weekend le Vif, mars 2017')).toBeVisible();
  await expect(page.locator('main a[href*="rtbf"], main a[href*="levif"]')).toHaveCount(0);

  await page.goto('/ceramiques');
  await expect(page.getByText('divines.Des')).toHaveCount(0);
  const ceramicFeature = page.locator('.ceramics-feature');
  await expect(ceramicFeature.locator('video')).toBeVisible();
  await expect(ceramicFeature.locator('.ceramics-feature-copy h2')).toHaveText('Terre, mer & mères divines');
  const collections = page.locator('.ceramics-collections summary');
  await expect(collections).toHaveText([/Oeufs alchimiques & amulettes/, /Vaisselle/, /Porte-savon/, /Cadaqués/i, /Pièces uniques/, /Commandes et personnalisations/]);
  await expect(page.getByText(/sous-verres|coquetier/i)).toHaveCount(0);

  await page.goto('/tarot');
  await expect(page.locator('.tarot-dream-about')).toBeVisible();

  await page.goto('/contact');
  const contactDirect = page.locator('.contact-direct');
  const contactColumns = await contactDirect.evaluate((section) => {
    const photo = section.querySelector('.contact-direct-photo')!.getBoundingClientRect();
    const copy = section.querySelector('.contact-direct-copy')!.getBoundingClientRect();
    return { photoLeft: photo.left, copyLeft: copy.left };
  });
  expect(contactColumns.photoLeft).toBeLessThan(contactColumns.copyLeft);
  await expect(page.locator('.contact-name')).toHaveText('Séverine Piette');
  await expect(page.locator('.contact-name')).toHaveCSS('text-transform', 'none');
  await expect(contactDirect).toContainText('severinepiettepr@gmail.com');

  await page.goto('/reservation');
  await expect(page.getByText('Votre consultation tarot')).toBeVisible();
  await expect(page.getByText('Votre roue astrologique')).toBeVisible();

  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of ['/ateliers', '/ceramiques', '/contact', '/illustrations']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBe(true);
  }
});

test('Arrow links use a consistent icon size and text spacing', async ({ page }) => {
  for (const path of ['/', '/ateliers', '/tarot', '/bonjour', '/presse', '/illustrations', '/ceramiques', '/contact', '/reservation', '/oeuvres/la-lune']) {
    await page.goto(path);
    const arrows = await page.locator('.arrow-link .arrow-icon').evaluateAll((icons) => icons.map((icon) => {
      const link = icon.closest('.arrow-link');
      const style = getComputedStyle(icon);
      return { width: style.width, height: style.height, gap: link ? getComputedStyle(link).gap : null };
    }));
    expect(arrows.length, path).toBeGreaterThan(0);
    expect(arrows.every(({ width, height, gap }) => width === '14px' && height === '14px' && gap === '8px'), `${path}: ${JSON.stringify(arrows)}`).toBe(true);
  }
});

test('Large page ornaments load image variants at least as wide as their rendered size', async ({ page }) => {
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/illustrations', '/ateliers', '/bonjour', '/contact']) {
      await page.goto(path);
      const ornaments = page.locator('.ornament');
      for (let index = 0; index < await ornaments.count(); index++) {
        const ornament = ornaments.nth(index);
        await ornament.scrollIntoViewIfNeeded();
        const { renderedWidth, sourceWidth, pixelRatio, source } = await ornament.evaluate(async (element) => {
          if (!(element instanceof HTMLImageElement)) throw new Error('Expected an ornament image');
          element.loading = 'eager';
          await element.decode();
          const source = new URL(element.currentSrc || element.src, document.baseURI);
          return {
            renderedWidth: element.getBoundingClientRect().width,
            sourceWidth: Number(source.searchParams.get('w')),
            pixelRatio: window.devicePixelRatio,
            source: source.href,
          };
        });
        expect(sourceWidth, `${path} at ${width}px: ${source}`).toBeGreaterThanOrEqual(Math.ceil(renderedWidth * pixelRatio));
      }
    }
  }
});

test('Anonymous visitors are denied access to admin pages and mutation APIs', async ({ page }) => {
  for (const path of ['/admin', '/admin/agenda', '/admin/oeuvre', '/admin/ornements', '/admin/textes', '/admin/medias']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
  for (const path of ['/api/artworks', '/api/admin/agenda', '/api/admin/appointments', '/api/admin/notifications', '/api/admin/content', '/api/admin/media']) {
    const response = await page.request.post(path);
    expect(response.status(), path).toBe(403);
  }
});

test('Hero particle animation respects reduced-motion preferences', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const egg = page.locator('.hero-egg');
  await expect(egg).toHaveCSS('opacity', '0', { timeout: 10000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(egg).toHaveCSS('opacity', '1');
});

for (const width of [375, 1440]) {
  test(`Public pages render without errors or horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
    for (const path of ['/', '/illustrations', '/ceramiques', '/oeuvres/la-lune', '/oeuvres/oeuf-phenix', '/oeuvres/assiette-au-crabe', '/oeuvres/carnet-moleskine', '/oeuvres/assiette-au-poulpe', '/oeuvres/cristaux', '/tarot', '/ateliers', '/reservation', '/bonjour', '/contact', '/mentions-legales', '/confidentialite', '/conditions-generales', '/login']) {
      const response = await page.goto(path); expect(response?.status(), path).toBe(200);
      await expect(page.locator('main h1'), path).toHaveCount(1);
      await expect(page.locator('.site-header .logo-signature'), path).toHaveText('Séverine Piette');
      const signatureFontSize = await page.locator('.site-header .logo-signature').evaluate((signature) => Number.parseFloat(getComputedStyle(signature).fontSize));
      expect(signatureFontSize, path).toBeGreaterThan(11);
      await expect(page.locator('.desktop-nav a').first(), path).toHaveAttribute('href', '/bonjour');
      await expect(page.locator('#mobile-menu nav a').first(), path).toHaveAttribute('href', '/bonjour');
      const { scrollWidth, overflowingElements } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        overflowingElements: [...document.querySelectorAll('body *')]
          .filter((element) => {
            const rect = element.getBoundingClientRect();
            return rect.left < -1 || rect.right > innerWidth + 1 || element.scrollWidth > element.clientWidth + 1;
          })
          .map((element) => {
            const rect = element.getBoundingClientRect();
            const className = typeof element.className === 'string' ? element.className : '';
            return `${element.tagName.toLowerCase()}.${className} [${Math.round(rect.left)}, ${Math.round(rect.right)}; ${element.clientWidth}/${element.scrollWidth}]`;
          })
          .slice(0, 5),
      }));
      expect(scrollWidth, `${path}: ${overflowingElements.join(', ')}`).toBeLessThanOrEqual(width);
    }
    expect(errors).toEqual([]);
  });
}

test('Images load on all public pages', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ['/', '/illustrations', '/ceramiques', '/oeuvres/la-lune', '/oeuvres/oeuf-phenix', '/oeuvres/assiette-au-crabe', '/oeuvres/carnet-moleskine', '/oeuvres/assiette-au-poulpe', '/oeuvres/cristaux', '/tarot', '/ateliers', '/reservation', '/bonjour', '/contact', '/mentions-legales', '/login']) {
    await page.goto(path);
    const images = page.locator('main img');
    for (let index = 0; index < await images.count(); index++) {
      const { naturalWidth, currentSrc } = await images.nth(index).evaluate(async (element) => {
        if (!(element instanceof HTMLImageElement)) throw new Error('Expected a page image');
        element.loading = 'eager';
        await element.decode();
        return { naturalWidth: element.naturalWidth, currentSrc: element.currentSrc };
      });
      expect(naturalWidth, `${path} image ${index}: ${currentSrc}`).toBeGreaterThan(0);
    }
  }
});

test('Home shows quick access, booking CTA, gift banner, press outlets and structured data', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.hero-quick a[href="/illustrations"]')).toBeVisible();
  await expect(page.locator('.hero-quick-cta')).toHaveAttribute('href', '/reservation');
  await expect(page.locator('.gift-banner-link')).toHaveAttribute('href', /motif=bon-tarot/);
  await expect(page.locator('.press-outlets li')).toHaveCount(4);
  const data = JSON.parse(await page.locator('script[type="application/ld+json"]').first().textContent() ?? '{}');
  const website = JSON.parse(await page.locator('script[type="application/ld+json"]').nth(1).textContent() ?? '{}');
  expect(website['@type']).toBe('WebSite');
  expect(data['@type']).toBe('ProfessionalService');
  expect(data.address.addressLocality).toBe('Bruxelles');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await expect(page.locator('.hero-quick-cta')).toBeVisible();
  await expect(page.locator('.hero-quick a[href="/illustrations"]')).toBeHidden();
  // Les témoignages vides ne s’affichent jamais.
  await page.goto('/tarot');
  await expect(page.locator('.testimonials')).toHaveCount(0);
  await expect(page.locator('.gift-banner')).toBeVisible();
});

test('Contact form sends a message (simulation) and prefills from the requested motive', async ({ page }) => {
  await page.goto('/contact?motif=ceramique&sujet=Collection%20Cadaqu%C3%A9s#formulaire');
  await expect(page.locator('select[name="motif"]')).toHaveValue('ceramique');
  await expect(page.locator('textarea[name="message"]')).toHaveValue(/Collection Cadaqués/);
  await expect(page.locator('.contact-form-privacy a')).toHaveAttribute('href', '/confidentialite');
  await page.locator('input[name="name"]').fill('Camille Test');
  await page.locator('input[name="email"]').fill('camille@example.org');
  await page.waitForTimeout(2700);
  await page.locator('.contact-form button[type="submit"]').click();
  await expect(page).toHaveURL(/envoi=ok/);
  await expect(page.locator('.contact-form-section .notice').first()).toBeVisible();
});

test('Contact API rejects foreign origins and invalid messages', async ({ request }) => {
  const foreign = await request.post('/api/contact', { headers: { origin: 'https://evil.example' }, form: { motif: 'tarot', name: 'X', email: 'x@example.org', message: 'm' }, maxRedirects: 0 });
  expect(foreign.status()).toBe(403);
  const invalid = await request.post('/api/contact', { form: { motif: 'tarot', name: 'X', email: 'pas-une-adresse', message: 'm', back: '/contact' }, maxRedirects: 0 });
  expect(invalid.status()).toBe(303);
  expect(invalid.headers().location).toContain('envoi=invalide');
  const redirectAttempt = await request.post('/api/contact', { form: { motif: 'tarot', name: 'X', email: 'x@example.org', message: 'm', back: 'https://evil.example' }, maxRedirects: 0 });
  expect(redirectAttempt.headers().location).toMatch(/^\/contact\?/);
});

test('Workshop visitors can ask to be told about the next dates', async ({ page }) => {
  await page.goto('/ateliers');
  const form = page.locator('#prochaines-dates');
  await form.locator('input[name="name"]').fill('Camille');
  await form.locator('input[name="email"]').fill('camille@example.org');
  await page.waitForTimeout(2700);
  await form.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/inscription=ok/);
  await expect(page.locator('#prochaines-dates .notice')).toBeVisible();
});

test('Illustration commission and ceramic order links lead to the contact form', async ({ page }) => {
  await page.goto('/illustrations');
  await expect(page.locator('.commission-block .commission-cta')).toHaveAttribute('href', '/contact?motif=illustration#formulaire');
  await expect(page.locator('.commission-steps')).toHaveCount(0);
  await page.goto('/ceramiques');
  await expect(page.locator('.collection-order a').first()).toHaveAttribute('href', /motif=ceramique&sujet=/);
});

test('Legal pages are linked from the footer with the site credit', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('.footer-legal');
  for (const [href, title] of [['/mentions-legales', 'Mentions légales'], ['/confidentialite', 'Politique de confidentialité'], ['/conditions-generales', 'Conditions générales de vente']]) {
    await expect(footer.locator(`a[href="${href}"]`)).toHaveCount(1);
    const response = await page.goto(href);
    expect(response?.status()).toBe(200);
    await expect(page.locator('main h1')).toHaveText(title);
    await expect(page.locator('main')).not.toContainText('[');
    await page.goto('/');
  }
  await expect(footer.locator('.footer-credit')).toHaveText('© 2026 arnaudpiette.com');
  await expect(footer.locator('.footer-credit')).toHaveAttribute('href', 'https://arnaudpiette.com');
});

test('SEO basics: robots, share image, titles and artwork metadata', async ({ page, request }) => {
  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toMatch(/Sitemap: http:\/\/127\.0\.0\.1:4322\/sitemap-index\.xml/);
  expect((await request.get('/og-default.jpg')).status()).toBe(200);
  await page.goto('/');
  await expect(page).toHaveTitle(/Bruxelles — La Cartonancienne$/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /max-image-preview:large/);
  await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
  await page.goto('/oeuvres/la-lune');
  await expect(page).toHaveTitle(/La Lune/);
  const description = await page.locator('meta[name="description"]').getAttribute('content');
  expect(description?.length ?? 0).toBeGreaterThan(50);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/_image\?|\.jpg/);
  await page.goto('/page-qui-nexiste-pas');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('Line breaks typed in the admin show on public pages, and templates add none', async ({ page }) => {
  for (const path of ['/', '/bonjour', '/tarot', '/ateliers', '/contact', '/illustrations', '/ceramiques', '/presse', '/reservation', '/oeuvres/la-lune', '/confidentialite', '/conditions-generales', '/mentions-legales', '/login']) {
    await page.goto(path);
    const stray = await page.locator('main p').evaluateAll((items) => items.filter((item) => /\n/.test(item.textContent ?? '')).map((item) => item.textContent));
    expect(stray, path).toEqual([]);
  }
  await page.goto('/ateliers');
  const intro = page.locator('.workshop-intro h1 + p');
  const heights = await intro.evaluate((item) => {
    const lineHeight = parseFloat(getComputedStyle(item).lineHeight);
    item.textContent = 'Un\nDeux\nTrois';
    return { lines: Math.round(item.getBoundingClientRect().height / lineHeight) };
  });
  expect(heights.lines).toBe(3);
});
