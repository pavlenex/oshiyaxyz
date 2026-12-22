import { createServer } from 'node:http'
import { bundle } from './build.mjs'
const port = Number(process.env.PORT ?? 5173)
createServer(async ({ url }, res) => {
  if (!['/', '/index.html'].includes(url.split('?')[0])) return res.writeHead(404).end()
  try {
    const html = await bundle(false)
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(html)
  } catch (error) {
    res.writeHead(500).end(String(error))
  }
}).listen(port, '127.0.0.1', () => console.log('OSHIYA • http://127.0.0.1:' + port))
