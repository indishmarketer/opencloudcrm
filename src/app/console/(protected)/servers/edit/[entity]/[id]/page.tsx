import { notFound } from "next/navigation";
import ServerRecordPage from "@/components/servers/admin/ServerRecordPage";

export default async function Page({params,searchParams}:{params:Promise<{entity:string;id:string}>;searchParams:Promise<{provider?:string}>}) {
  const p=await params;const q=await searchParams;
  if(p.entity!=='providers'&&p.entity!=='plans')notFound();
  if(p.id!=='new'&&!/^[1-9]\d{0,9}$/.test(p.id))notFound();
  const parentId=q.provider&&/^[1-9]\d{0,9}$/.test(q.provider)?Number(q.provider):undefined;
  return <ServerRecordPage entity={p.entity} id={p.id==='new'?null:Number(p.id)} parentId={parentId}/>;
}
