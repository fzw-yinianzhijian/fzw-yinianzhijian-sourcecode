import vue from '@vitejs/plugin-vue'
import { readFileSync } from 'node:fs'

// Use the installed theme at build time. Keep its reset and typography out of the editor.
function plumeStyles() {
  const root = new URL(
    './lib/client/',
    import.meta.resolve('vuepress-theme-plume/package.json'),
  )
  const read = (path) => readFileSync(new URL(path, root), 'utf8')
  const id = 'virtual:plume-preview-css'
  return {
    name: 'plume-preview-css',
    resolveId(name) {
      if (name === id) return '\0' + id
    },
    load(name) {
      if (name !== '\0' + id) return
      const css = [
        'vars',
        'normalize',
        'icons',
        'utils',
        'content',
        'mark',
        'code',
        'hint-container',
        'md-enhance',
      ].map((file) => read('styles/' + file + '.css'))
      for (const file of ['VPDocMeta', 'global/VPLinkCard']) {
        const style = read('components/' + file + '.vue').match(
          /<style scoped>([\s\S]*?)<\/style>/,
        )
        if (!style) throw Error('无法读取 Plume 样式 ' + file)
        css.push(style[1].replace(/:deep\(([^)]+)\)/g, '$1'))
      }
      return 'export default ' + JSON.stringify(css.join('\n'))
    },
  }
}

export default {
  plugins: [
    vue(),
    plumeStyles(),
    {
      name: 'teahouse-public-assets',
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url?.startsWith('/additionfile/'))
            req.url = '/admin' + req.url
          next()
        })
      },
    },
  ],
  publicDir:
    process.env.NODE_ENV === 'production' ? false : '../docs/.vuepress/public',
  base: '/admin/',
  build: {
    copyPublicDir: false,
    outDir: '../docs/.vuepress/dist/admin',
    emptyOutDir: true,
  },
}
