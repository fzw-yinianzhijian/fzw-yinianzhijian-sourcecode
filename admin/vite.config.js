import vue from '@vitejs/plugin-vue'
export default {
  plugins: [
    vue(),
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
