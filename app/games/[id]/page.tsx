import {Feed} from '@/components/LibraryFeed'
export default async function Game({params}:{params:Promise<{id:string}>}){
  return <Feed id={(await params).id}/>
}
