# carsoreo.github.io

[![tests](https://github.com/carsoreo/carsoreo.github.io/actions/workflows/test.yml/badge.svg)](https://github.com/carsoreo/carsoreo.github.io/actions/workflows/test.yml)
[![Live site](https://img.shields.io/badge/live-carsoreo.github.io-007190?style=flat-square)](https://carsoreo.github.io)
![No framework](https://img.shields.io/badge/framework-none-0D2B33?style=flat-square)
![Hosted on GitHub Pages](https://img.shields.io/badge/hosted-GitHub_Pages-00978D?style=flat-square&logo=github)

My resume site: one static page in plain HTML, CSS and JavaScript, with no framework, no build step and no dependencies.

**→ [carsoreo.github.io](https://carsoreo.github.io)**

## What's in it

- **The pool.** The hero is a WebGL2 scene in [`water.js`](water.js). A sheet of light is pushed around by moving waves and lands on the floor; where it bunches up, the floor is bright. The name is drawn through the same water, so ripples from the pointer or the terminal bend the letters. The real heading stays in the page for search and screen readers, and without WebGL the hero is a flat color with the heading on top.
- **A career chart drawn to scale.** Each bar runs from a role's first month to its last, and the role being read lights up.
- **A K-means demo** next to the DataMatch project, which used the same method to group records.
- **A working terminal.** It takes typed commands (`help`, `certs`, `open projects`), with Tab completion and history. Commands about the resume read their answers from the page's own markup, so the two can't disagree.
- **A support case to solve.** Type `case` in the terminal: a made-up laptop has stopped reporting, and there are six tools to find out why. The fix only works once the cause has been found.
- **A layout grid** that can be switched on over the page, with each heading's live type settings.
- **Light and dark themes** built on `light-dark()`. They follow the system until the switch in the nav is used.
- **A motion switch.** It starts on the system's reduced-motion setting, and the page is complete with it off.
- **Contrast.** The palette is from Sanzo Wada's *A Dictionary of Color Combinations*; a test checks the text pairs against WCAG AA.

## Structure

```
index.html                 the content
style.css                  tokens, layout, themes and motion
app.js                     nav, chart, K-means demo, terminal, GitHub list
water.js                   the hero's WebGL scene
case.js                    the support case in the terminal
404.html                   shown for any missing address
fonts/                     self-hosted fonts, all under the SIL Open Font License
Carson-Orejola-Resume.pdf  the resume the buttons open; replace it to update
images/                    project photos, Durham photos, and the link-preview image (og.jpg: the first screen at 1200 by 630 without the menu, buttons and terminal; take it again when the opening text changes)
docs/design-system.md      color, type, layout and motion rules
docs/ui-teardown.md        research behind the first version of the design
test/site.test.mjs         static checks
```

## Running locally

It's a static page, so any file server works:

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

Pushing to `main` deploys to GitHub Pages.

## Tests

```sh
node --test
```

The tests check that every local file and in-page link resolves, ids are unique and match the scripts, images have alt text and the right dimensions, the link-preview image matches its meta tags, and the palette keeps its contrast. They run on every push.

## Related

- [photography](https://github.com/carsoreo/photography): the gallery at [/photography](https://carsoreo.github.io/photography/)
