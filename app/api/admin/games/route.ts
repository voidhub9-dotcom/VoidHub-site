import {withHistory,libraryPath} from '@/lib/history'
import { adminRequest } from '@/lib/admin-auth'
import { getFile, saveFile } from '@/lib/github-storage'
import { GAMES_FILE } from '@/lib/games-file'

export const dynamic = 'force-dynamic'

function authorized(req: Request) {
  return adminRequest(req)
}

async function getGames() {
  const data = await getFile(GAMES_FILE)

  if (!data) return []

  return Array.isArray(data) ? data : []
}

async function saveGames(games: any[]) {
  if (!await withHistory(libraryPath,JSON.stringify(games,null,2),async()=>{ await saveFile(GAMES_FILE,games); return true })) throw Error('Could not back up library')
}

export async function GET(req: Request) {
  try {
    if (!authorized(req)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    return Response.json(await getGames(), {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Pragma': 'no-cache',
      },
    })
  } catch (error: any) {
    console.error(error)

    return Response.json(
      { error: error?.message || 'Failed to load games' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    if (!authorized(req)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()

    const games = await getGames()

    const newGame = {
      ...body,
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    games.unshift(newGame)

    await saveGames(games)

    return Response.json(newGame)
  } catch (error: any) {
    console.error(error)

    return Response.json(
      { error: error?.message || 'Failed to create game' },
      { status: 500 }
    )
  }
}

export async function PUT(req: Request) {
  try {
    if (!authorized(req)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()

    if (!body.id) {
      return Response.json(
        { error: 'Game ID required' },
        { status: 400 }
      )
    }

    const games = await getGames()

    const index = games.findIndex((g: any) => g.id === body.id)

    if (index === -1) {
      return Response.json(
        { error: 'Game not found' },
        { status: 404 }
      )
    }

    games[index] = {
      ...games[index],
      ...body,
      updatedAt: new Date().toISOString(),
    }

    await saveGames(games)

    return Response.json(games[index])
  } catch (error: any) {
    console.error(error)

    return Response.json(
      { error: error?.message || 'Failed to update game' },
      { status: 500 }
    )
  }
}

export async function DELETE(req: Request) {
  try {
    if (!authorized(req)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()

    // { all: true } wipes the whole list (admin "Reset all games").
    if (body.all === true) {
      await saveGames([])
      return Response.json({ success: true, deleted: 'all' })
    }

    if (!body.id) {
      return Response.json(
        { error: 'Game ID required' },
        { status: 400 }
      )
    }

    const games = await getGames()

    const filtered = games.filter(
      (g: any) => g.id !== body.id
    )

    await saveGames(filtered)

    return Response.json({
      success: true,
      deletedId: body.id,
    })
  } catch (error: any) {
    console.error(error)

    return Response.json(
      { error: error?.message || 'Failed to delete game' },
      { status: 500 }
    )
  }
}

export async function PATCH(req:Request) {
  if(!authorized(req)) return Response.json({}, {status:401})
  const {order}=await req.json()
  const games=await getGames()
  const byId=new Map(games.map(g=>[String(g.id),g]))
  if(!Array.isArray(order)||!order.length||order.length!==games.length||new Set(order).size!==games.length||order.some(id=>!byId.has(id)))
    return Response.json({error:'Game list changed. Refresh and try again.'},{status:409})
  await saveGames(order.map(id=>byId.get(id)))
  return Response.json({ok:true})
}
