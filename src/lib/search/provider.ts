import "server-only";

export type SearchResult = { title:string; url:string; snippet:string };

export async function searchWeb(query:string):Promise<SearchResult[]> {
  const endpoint=process.env.WEB_SEARCH_ENDPOINT;
  const apiKey=process.env.WEB_SEARCH_API_KEY;
  if(!endpoint||!apiKey) throw new Error("Web search is not configured.");
  const url=new URL(endpoint);
  if(url.protocol!=="https:") throw new Error("Web search endpoint must use HTTPS.");

  const response=await fetch(url.toString(),{
    method:"POST",
    headers:{"Content-Type":"application/json",Authorization:`Bearer ${apiKey}`},
    body:JSON.stringify({query:query.slice(0,1000),limit:5}),
    cache:"no-store",
  });
  if(!response.ok) throw new Error("Search provider request failed.");
  const payload=await response.json() as {results?:Array<{title?:string;url?:string;snippet?:string;description?:string}>};
  return (payload.results??[]).slice(0,5).flatMap(item=>{
    if(!item.title||!item.url)return [];
    try{
      const resultUrl=new URL(item.url);
      if(resultUrl.protocol!=="https:")return [];
      return [{title:item.title.slice(0,200),url:resultUrl.toString(),snippet:(item.snippet??item.description??"").slice(0,2000)}];
    }catch{return [];}
  });
}