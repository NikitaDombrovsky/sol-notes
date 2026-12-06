const configName='sol_cloud_project';
const config=JSON.parse(localStorage.getItem(configName)||'null') || {
 url:'https://bijgpdjjzebttghjhfoz.supabase.co',
 key:'sb_publishable_dUIpwLoOzigWEATJZMK3HQ_5FDu3bp8'
};
const client=config && supabase.createClient(config.url,config.key,{auth:{detectSessionInUrl:false}});
const hosted=!!client;
const dialog=document.querySelector('#accountDialog'),form=document.querySelector('#accountForm');
let account=null,pending=false,saving=null,syncError='';
const cloudForm=document.querySelector('#cloudForm');
cloudForm.onsubmit=e=>{
 e.preventDefault();
 const url=cloudForm.elements.url.value.trim(), key=cloudForm.elements.key.value.trim();
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)){
  document.querySelector('#cloudError').textContent='Нужны Project URL вида https://….supabase.co и ключ sb_publishable_…';return;
 }
 localStorage.setItem(configName,JSON.stringify({url,key}));location.reload();
};
async function api(path,data){
 if(path==='me'){
  const {data:{session},error}=await client.auth.getSession();if(error)throw error;
  if(!session)return null;
  const {data:row,error:readError}=await client.from('sol_vaults').select('notes,positions,version').eq('owner',session.user.id).maybeSingle();
  if(readError)throw readError;
  return {id:session.user.id,login:session.user.email,notes:row?.notes,positions:row?.positions||{},version:row?.version||0};
 }
 if(path==='notes'){
  const next={notes:data.notes,positions:account.positions,version:data.version+1};
  const table=client.from('sol_vaults');
  const query=data.version?table.update(next).eq('owner',data.id).eq('version',data.version):table.insert({...next,owner:data.id});
  const {data:row,error}=await query.select('version').maybeSingle();
  if(error&&error.code!=='23505')throw error;
  if(!row)throw Error('На другом устройстве появилась новая версия. Скопируйте свои правки и откройте SOL заново.');
  return row;
 }
 if(path==='logout'){const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;return}
 const args={email:data.login.trim(),password:data.password};
 const result=path==='register'?await client.auth.signUp(args):await client.auth.signInWithPassword(args);
 if(result.error)throw result.error;
 if(!result.data.session)throw Error('Проверьте почту, подтвердите адрес и войдите в SOL.');
}
