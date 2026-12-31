// The embedded image inherits color-scheme from GitHub's page.
import { readFileSync, writeFileSync } from 'node:fs'

const [lightPath, darkPath, target] = process.argv.slice(2)
function layer(file, theme) {
  const source = readFileSync(file, 'utf8')
  const match = source.match(/<svg\b([^>]*)>([\s\S]*)<\/svg>/)
  if (!match) throw new Error('Invalid SVG')
  const viewBox = match[1].match(/viewBox="([^"]+)"/)?.[1] || '0 0 1500 655'
  // Keep gradients, patterns and their references local to each variant.
  const body = match[2].replace(/\bid="/g, 'id="' + theme + '-')
    .replace(/url\(#/g, 'url(#' + theme + '-')
    .replace(/href="#/g, 'href="#' + theme + '-')
  return { viewBox, body }
}
const light = layer(lightPath, 'light')
const dark = layer(darkPath, 'dark')
if (dark.viewBox !== light.viewBox) throw new Error('Theme dimensions differ')
const [, , width, height] = light.viewBox.split(/\s+/)
writeFileSync(target, `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="${light.viewBox}">
<style>
.dark {display:none}
@media (prefers-color-scheme: dark) {
  .light {display:none}
  .dark {display:inline}
}
</style>
<g class="light">${light.body}</g>
<g class="dark">${dark.body}</g>
</svg>\n`)
