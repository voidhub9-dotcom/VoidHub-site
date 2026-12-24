import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { getFile } from '@/lib/github-storage'
import { GAMES_FILE } from '@/lib/games-file'

export const dynamic = 'force-dynamic'

interface Game { placeId?: string; robloxUrl?: string }
interface Icon { targetId: number; state: string; imageUrl?: string }

async function artwork() {
  const games: Game[] = await getFile(GAMES_FILE)
  const ids = Array.from(new Set(games.map(game => String(game.placeId || game.robloxUrl?.match(/games\/(\d+)/)?.[1] || ''))
    .filter(id => /^\d{1,16}$/.test(id)))).slice(0, 24)
  if (!ids.length) throw new Error('Empty library')
  const response = await fetch('https://thumbnails.roblox.com/v1/places/gameicons?placeIds=' + ids.join(',') +
    '&returnPolicy=PlaceHolder&size=150x150&format=Png&isCircular=false', { signal: AbortSignal.timeout(4500), cache: 'no-store' })
  if (!response.ok) throw new Error('Icons unavailable')
  const { data }: { data: Icon[] } = await response.json()
  const results = await Promise.allSettled(ids.map(async id => {
    const src = data.find(item => String(item.targetId) === id && item.state === 'Completed')?.imageUrl
    if (!src || !/^https:\/\/[a-z0-9-]+\.rbxcdn\.com\//i.test(src)) throw new Error('Icon pending')
    const image = await fetch(src, { signal: AbortSignal.timeout(4500), redirect: 'error', next: { revalidate: 86400 } })
    if (!image.ok || !image.headers.get('content-type')?.toLowerCase().startsWith('image/png')) throw new Error('Invalid image')
    return 'data:image/png;base64,' + Buffer.from(await image.arrayBuffer()).toString('base64')
  }))
  const icons = results.flatMap(item => item.status === 'fulfilled' ? [item.value] : [])
  if (icons.length < Math.min(ids.length, 4)) throw new Error('Too few icons')
  return icons
}

function Tiles({ icons }: { icons: string[] }) {
  return (
    <div style={{display:'flex', position:'absolute', width:900, height:900, top:-45, left:-45, transform:'rotate(-10deg)'}}>
      {Array.from({length:36}, (_,i) => (
        <img key={i} width={138} height={138} src={icons[i % icons.length]} alt=""
          style={{position:'absolute',left:6+i%6*150,top:6+Math.floor(i/6)*150,borderRadius:26,border:'2px solid #62626b'}} />
      ))}
    </div>
  )
}

export async function GET(_request: Request, {params}: {params: Promise<{asset:string}>}) {
  const {asset} = await params
  if (!['wall.png', 'share.png', 'preview', 'wall'].includes(asset)) return new Response(null,{status:404})
  const share = asset === 'share.png' || asset === 'preview'
  try {
    const icons = await artwork()
    const logo = share ? 'data:image/png;base64,' + (await assetFile('logo.png')).toString('base64') : ''
    const width = share ? 1200 : 810
    const height = share ? 630 : 810
    const card = (
      <div style={{width,height,display:'flex',position:'relative',background:'#050506',color:'white',overflow:'hidden'}}>
        <div style={{display:'flex',position:'absolute',width:810,height:810,right:share?-70:0,top:share?-90:0}}>
          <Tiles icons={icons}/>
        </div>
        {share && <div style={{display:'flex',width,height,alignItems:'center',position:'absolute',backgroundImage:'linear-gradient(90deg, #050506 32%, rgba(5,5,6,0.96) 44%, rgba(5,5,6,0) 67%)'}}>
          <div style={{display:'flex',width:600,height,flexDirection:'column',alignItems:'center',justifyContent:'center'}}>
            <img src={logo} alt="" width={430} height={430} style={{marginTop:-95,marginBottom:-75}}/>
            <div style={{display:'flex',fontWeight:700,fontSize:126,letterSpacing:-8,textShadow:'2px 0 0 white, -2px 0 0 white, 0 2px 0 white, 0 -2px 0 white'}}>VoidHub</div>
            <div style={{display:'flex',fontSize:41,letterSpacing:-1.6,color:'#e7e8ec'}}>10+ Games. One script.</div>
            <div style={{display:'flex',marginTop:38,fontSize:20,letterSpacing:5,color:'#babcc4'}}>VOIDON.TOP</div>
          </div>
        </div>}
      </div>
    )
    const png = await new ImageResponse(card,{width,height}).arrayBuffer()
    return new Response(png,{headers:{'Content-Type':'image/png','Cache-Control':'public, max-age=120, s-maxage=300, stale-while-revalidate=60'}})
  } catch {
    const fallback = share ? await assetFile('voidhub-tilt.jpg') : await assetFile('game-wall.webp')
    return new Response(new Uint8Array(fallback),{headers:{
      'Content-Type':share?'image/jpeg':'image/webp','Cache-Control':'public, max-age=30'
    }})
  }
}

async function assetFile(name: 'logo.png' | 'voidhub-tilt.jpg' | 'game-wall.webp') {
  try {
    return await readFile(process.cwd() + '/public/' + name)
  } catch {
    const res = await fetch('https://www.voidon.top/' + name, { signal: AbortSignal.timeout(3000) })
    if (!res.ok) throw new Error('Artwork missing')
    return Buffer.from(await res.arrayBuffer())
  }
}
