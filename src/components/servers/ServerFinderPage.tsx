import ServerDirectory from "@/components/servers/ServerDirectory";
import { searchDirectory, directoryProviders } from "@/lib/servers/directory";
import { directoryQuerySchema, type DirectoryQuery, type DirectoryResult } from "@/lib/servers/directorySearch";
import { getServerContent } from "@/lib/servers/content";
export default async function ServerFinderPage({category='all',query}:{category?:DirectoryQuery['category'];query?:DirectoryQuery}) {
  const initialQuery=directoryQuerySchema.parse(query??{category});
  let initial:DirectoryResult={products:[],total:0,page:1,suggestions:[],unresolved:false,version:'0',notice:''};
  try{initial=(await searchDirectory(initialQuery)).result;}catch{initial.notice='The catalog is temporarily unavailable. Please try again shortly.';}
  const [page,providers]=await Promise.all([getServerContent(),directoryProviders().catch(()=>[])]);
  return <ServerDirectory initial={initial} initialQuery={initialQuery} content={page.content} providers={providers}/>;
}
