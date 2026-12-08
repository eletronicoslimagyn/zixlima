import {grupos} from './zix-premium-taxonomia.js?v=marcas1';
import {SUPABASE_URL,SUPABASE_ANON_KEY} from './config.js';
const $=id=>document.getElementById(id);
const cats=[['carros','🚗','Carros'],['motos','🏍️','Motos'],['caminhoes','🚚','Caminhões'],['pecas','🔧','Peças e acessórios'],['eletronicos','📱','Eletrônicos'],['imoveis','🏠','Imóveis'],['alugueis','🏘️','Aluguéis'],['casa','🛋️','Casa e móveis'],['servicos','🧰','Serviços'],['outros','📦','Outros']];
const label=Object.fromEntries(cats.map(x=>[x[0],x[2]]));
const icon=Object.fromEntries(cats.map(x=>[x[0],x[1]]));
// Existing listing.category remains the authoritative category. No DB writes or migration.
const zpAliases={
 'Casas':['casa','sobrado'], 'Apartamentos':['apartamento','apto'], 'Terrenos e lotes':['terreno','lote'], 'Imóveis comerciais':['sala comercial','galpão','loja comercial'], 'Chácaras e fazendas':['chácara','fazenda','sítio'],
 'Celulares e smartphones':['celular','smartphone','iphone','galaxy'], 'Acessórios para celulares':['carregador','cabo usb','capa de celular','película'], 'TV e vídeo':['televisão','smart tv','televisor'], 'Áudio e som':['caixa de som','soundbar','fone de ouvido','alto falante'], 'Câmeras e drones':['câmera','drone'], 'Relógios inteligentes':['smartwatch','relógio inteligente'], 'Notebooks':['notebook','laptop','macbook'], 'Computadores':['computador','desktop'], 'Monitores':['monitor'], 'Periféricos':['teclado','mouse','webcam'], 'Redes e roteadores':['roteador','switch de rede'], 'Hardware':['placa mãe','processador','placa de vídeo','memória ram','ssd'], 'Games e consoles':['playstation','xbox','nintendo','console'], 'Impressoras':['impressora'],
 'Móveis':['sofá','mesa de jantar','guarda roupa','cômoda','cadeira','armário','cama'], 'Eletrodomésticos':['geladeira','fogão','microondas','máquina de lavar','freezer'], 'Decoração':['quadro decorativo','tapete','vaso decorativo'], 'Jardinagem':['cortador de grama','jardinagem'], 'Iluminação':['luminária','lustre'], 'Assistência técnica':['assistência técnica','conserto de celular','conserto de computador'], 'Reformas e manutenção':['reforma','pintor','eletricista','encanador'], 'Transporte e frete':['frete','mudança'], 'Serviços digitais':['criação de site','desenvolvimento web'], 'Vagas de emprego':['vaga de emprego','contrata se'], 'Estágios':['estágio'], 'Bicicletas':['bicicleta'], 'Perfumes':['perfume','colônia'], 'Roupas':['vestido','camiseta','calça'], 'Calçados':['sapato','tênis','sandália'], 'Ferramentas':['furadeira','parafusadeira','serra elétrica'], 'Livros e revistas':['livro','revista'], 'Instrumentos musicais':['violão','guitarra','piano'], 'Acessórios para pets':['coleira','cama para cachorro'], 'Alimentos para pets':['ração'], 'Brinquedos':['brinquedo','boneca'], 'Pneus e rodas':['pneu','roda de liga'], 'Som automotivo':['som automotivo'], 'Barcos e náutica':['barco','lancha'], 'Ônibus e vans':['ônibus','micro ônibus','van'], 'Temporada':['temporada']
};
const zpNorm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function zpTerms(sub){return [...new Set([sub,...(zpAliases[sub]||[])])].map(v=>v.replace(/[^\p{L}\p{N}\s-]/gu,'').trim()).filter(Boolean);}
function zpAdCategory(x){const original=label[x.category]||'Outros';const choices=grupos.flatMap(g=>g[3]).filter(([key])=>key===x.category).map(([,name])=>name);const explicit=String(x.description||'').match(/^SUBCATEGORIA:\s*([^\r\n]+)/im)?.[1]?.trim();if(explicit&&choices.includes(explicit))return original+' · '+explicit;const title=zpNorm(x.title);const found=choices.filter(sub=>(zpAliases[sub]||[]).some(term=>title.includes(zpNorm(term))));return found.length===1?original+' · '+found[0]:original;}

const money=n=>Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const priceText=x=>
  x.category==='servicos' && Number(x.price)===0
    ? 'A combinar'
    : money(x.price);
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
let editingId=null;
let db=null,user=null,cat='',page=0,more=false;const PAGE=12;
function msg(t){$('notice').textContent=t||'';$('notice').hidden=!t}
function dialog(id){const d=$(id);if(!d.open)d.showModal()}
function safe(url){try{const u=new URL(url);return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}}
// Compartilhamento individual: o ID fica no banco e a URL funciona no GitHub Pages.
const zixLinkFor=x=>{
  // A Edge Function entrega titulo e foto aos aplicativos sociais.
  return 'https://anuncios.zixlima.com.br/?anuncio='+encodeURIComponent(String(x.id));
};
const zixIsPublished=x=>x.status==='approved'&&(!x.zix_expires_at||new Date(x.zix_expires_at).getTime()>Date.now());
let zixToastTimer;
function zixShareNotice(text){
  const area=$('zixShareNotice');if(!area){alert(text);return}
  area.textContent=text;
  clearTimeout(zixToastTimer);
  zixToastTimer=setTimeout(()=>area.textContent='',4500);
}
async function zixCopyLink(x){
  const link=zixLinkFor(x);
  try{
    if(!navigator.clipboard?.writeText)throw Error('Sem API Clipboard');
    await navigator.clipboard.writeText(link);
    zixShareNotice('Link do anúncio copiado!');
  }catch{
    const input=el('textarea');input.value=link;
    input.style.position='fixed';input.style.opacity='0';document.body.append(input);
    input.select();
    const done=document.execCommand?.('copy');input.remove();
    if(done)zixShareNotice('Link copiado!');
    else window.prompt('Copie o link do anúncio:',link);
  }
}
async function zixNativeShare(x){
  const url=zixLinkFor(x);
  if(navigator.share){
    try{
      await navigator.share({title:x.title,text:`${x.title} - ${priceText(x)} | ZixLima`,url});
      return;
    }catch(e){if(e?.name==='AbortError')return}
  }
  await zixCopyLink(x);
}
function zixWhatsPhone(value){
  let n=String(value||'').replace(/\D/g,'');
  if(n.startsWith('00'))n=n.slice(2);
  if((n.length===10||n.length===11)&&!n.startsWith('55'))n='55'+n;
  return /^55\d{10,11}$/.test(n)?n:'';
}
function zixShareControls(x){
  const controls=el('div','zix-share-actions');
  const share=el('button','zix-share-button','🔗 Compartilhar');share.type='button';
  share.onclick=ev=>{ev.stopPropagation();void zixNativeShare(x)};
  const copy=el('button','zix-share-button zix-share-copy','📋 Copiar link');copy.type='button';
  copy.onclick=ev=>{ev.stopPropagation();void zixCopyLink(x)};
  const whatsapp=el('a','zix-share-button zix-share-whatsapp','🟢 WhatsApp');
  const phone=zixWhatsPhone(x.phone);
  if(phone){
    whatsapp.href='https://wa.me/'+phone+'?text='+encodeURIComponent(`Olá! Tenho interesse neste anúncio no ZixLima:\n${x.title} - ${priceText(x)}\n${zixLinkFor(x)}`);
    whatsapp.target='_blank';whatsapp.rel='noopener noreferrer';
  }else{
    whatsapp.removeAttribute('href');whatsapp.title='Anunciante sem WhatsApp válido';
    whatsapp.setAttribute('aria-disabled','true');
    whatsapp.style.opacity='.5';whatsapp.style.pointerEvents='none';
  }
  whatsapp.onclick=ev=>ev.stopPropagation();
  controls.append(share,copy,whatsapp);
  return controls;
}

// ZIX_PRODUCT_STATUS_V1

const zixProductLabels = {
    novo: 'Novo',
    usado: 'Usado',
    recondicionado: 'Recondicionado'
};

function zixProductRead(value) {
    const text = String(value || '');

    const pattern =
        /(?:^|\r?\n)\[ZIX_PRODUTO:(novo|usado|recondicionado|nao_informado):(disponivel|esgotado)\]\s*$/;

    const match = text.match(pattern);

    return {
        condition: match ? match[1] : 'nao_informado',
        stock: match ? match[2] : 'disponivel',
        description: match
            ? text.slice(0, match.index).trimEnd()
            : text
    };
}

function zixProductEncode(description, form) {
    const condition = String(
        form.get('zix_condition') || 'nao_informado'
    );

    const stock = String(
        form.get('zix_stock') || 'disponivel'
    );

    if (![
        'novo','usado',
        'recondicionado','nao_informado'
    ].includes(condition)) {
        throw Error('Condicao invalida.');
    }

    if (!['disponivel','esgotado'].includes(stock)) {
        throw Error('Disponibilidade invalida.');
    }

    const clean = zixProductRead(description).description;

    if (condition === 'nao_informado'
        && stock === 'disponivel') {
        return clean;
    }

    return clean + '\n[ZIX_PRODUTO:'
        + condition + ':' + stock + ']';
}

function showDetail(x){
  const r=$('detail');
    r.replaceChildren(el('h2','',x.title));

    const info = zixProductRead(x.description);

    if (info.stock === 'esgotado') {
        r.append(el(
            'p','zix-detail-soldout','PRODUTO ESGOTADO'
        ));
    }

    if (zixProductLabels[info.condition]) {
        r.append(el(
            'span',
            'zix-condition-badge zix-condition-'
                + info.condition,
            zixProductLabels[info.condition]
        ));
    }
  const urls=(x.photos||[]).map(safe).filter(Boolean);
  if(urls.length){
    const img=el('img','detailPhoto');img.src=urls[0];img.alt='Foto do anúncio';r.append(img);
    const strip=el('div','detailPhotos');
    urls.forEach(url=>{const t=el('img');t.alt='Ver foto';zixLoadThumbnail(t,url);t.onclick=()=>img.src=url;strip.append(t)});
    r.append(strip);
  }
  r.append(el('h2','price',priceText(x)),el('p','muted',`${x.city} - ${x.state} · ${label[x.category]||'Outros'}`),el('p','detailDescription',zixProductRead(x.description).description));
  const phone=zixWhatsPhone(x.phone);
  if(phone){
    const a=el('a','primary','Conversar no WhatsApp');
    a.href='https://wa.me/'+phone+'?text='+encodeURIComponent('Olá! Tenho interesse no anúncio: '+x.title);
    a.target='_blank';a.rel='noopener noreferrer';r.append(a);
  }
  // ZIX_OWNER_EDIT_DETAIL_V1
  if(user && x.user_id===user.id){
    const editar=el(
      'button','primary','✏️ Editar meu anúncio'
    );
    editar.type='button';
    editar.style.cssText=
      'display:block;width:100%;margin:15px 0;' +
      'padding:14px;font-size:17px;font-weight:700;';
    editar.onclick=()=>{
      $('detailDialog').close();
      editListing(x);
    };
    r.append(editar);
    r.append(el('p','muted',
      'Após salvar, o anúncio volta para aprovação.'));
  }
  if(zixIsPublished(x))r.append(zixShareControls(x));
  else r.append(el('p','zix-share-pending','Este anúncio ainda não pode ser compartilhado publicamente. Aguarde a aprovação ou renovação.'));
  dialog('detailDialog');
}
async function zixOpenLinkedAd(){
  const id=new URL(window.location.href).searchParams.get('anuncio');
  if(!id)return;
  // O identificador do Supabase e um UUID. Nao carregar anuncios privados.
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)){
    zixUnavailable('Link de anúncio inválido.');return;
  }
  if(!db){zixUnavailable('Não foi possível conectar ao ZixLima. Atualize a página para tentar novamente.');return;}
  try{
    const {data,error}=await db.from('listings').select('*')
      .eq('id',id).eq('status','approved')
      .or('zix_expires_at.is.null,zix_expires_at.gt.'+new Date().toISOString()).maybeSingle();
    if(error)throw error;
    if(!data){zixUnavailable('Este anúncio não está disponível. Pode estar aguardando aprovação, vencido ou ter sido excluído.');return;}
    showDetail(data);
  }catch(e){
    console.error('Falha ao carregar link do anúncio:',e);
    zixUnavailable('Não foi possível carregar este anúncio. Tente novamente em instantes.');
  }
}
function zixUnavailable(text){
  const area=$('detail');area.replaceChildren(el('h2','','Anúncio indisponível'),el('p','',text));
  dialog('detailDialog');
}

function resetEditor(){
  editingId=null;
  $('postForm').reset();zpResetPost();
  $('postForm').querySelector('h2').textContent='Publicar anúncio';
  $('postForm').querySelector('[type=submit]').textContent=
    'Enviar para aprovação';
  $('postMsg').textContent='';
}

function editListing(x){
  if(!user || x.user_id!==user.id){
    alert('Você não tem permissão para editar.');
    return;
  }

  resetEditor();
  editingId=x.id;
  const f=$('postForm');
  const set=(name,value)=>{
    const input=f.elements.namedItem(name);
    if(input) input.value=value??'';
  };

  set('title',x.title);
  set('category',x.category);
  set('price',x.price);
  zixPriceCheck.checked=
    x.category==='servicos' && Number(x.price)===0;
  syncPriceMode();
  set('city',x.city);
  set('state',x.state);
  set('phone',x.phone);

  const productInfo = zixProductRead(x.description);
    set('zix_condition', productInfo.condition);
    set('zix_stock', productInfo.stock);
    let description = productInfo.description;

  if(x.category==='alugueis'){
    const campos={
      rental_type:'TIPO DE ALUGUEL',
      rental_period:'PERÍODO',
      rental_rooms:'QUARTOS',
      rental_deposit:'CAUÇÃO'
    };
    for(const [field,label] of Object.entries(campos)){
      const line=description.split('\n').find(
        s=>s.startsWith(label+': ')
      );
      if(line){
        const value=line.slice(label.length+2);
        set(field,value==='Não informado'?'':value);
      }
    }
    if(description.includes('\n\n')){
      description=description.split('\n\n').slice(1).join('\n\n');
    }
  }

  const zpMatch=description.match(/^SUBCATEGORIA: (.+)\n/);zpRestorePost(x.category,zpMatch?.[1]?.trim()||'');if(zpMatch){description=description.slice(zpMatch[0].length);}set('description',description);
  syncRental();
  f.querySelector('h2').textContent='Editar anúncio';
  f.querySelector('[type=submit]').textContent='Salvar e enviar para aprovação';
  $('postMsg').textContent=
    'Ao salvar, o anúncio voltará para aprovação. '
    +'O código original será mantido.';
  dialog('postDialog');
}


// ZIX_IMAGE_ENGINE_2


// ZIX_STORAGE_ENGINE_3

const ZIX_R2="https://zixlima-storage-engine.suportezixlima.workers.dev";

async function zixEncodeR2(file){

  const bytes=new Uint8Array(await file.arrayBuffer());

  let raw="";

  for(let i=0;i<bytes.length;i+=8192)
    raw+=String.fromCharCode(...bytes.subarray(i,i+8192));

  return btoa(raw);
}

async function zixUploadR2(file){

  const {data,error}=await db.auth.getSession();

  if(error || !data.session?.access_token)
    throw Error("Entre novamente na sua conta.");

  if(file.type!=="image/webp" || file.size>400000)
    throw Error("Formato de foto incompatível.");

  let thumb=null;

  try{

    const small=await window.ZixImageOptimizer.cached(file,{
      maxBytes:90000,
      maxInputBytes:400000,
      maxDimension:640
    });

    if(small.size<=90000 &&
       small.type==="image/webp")
      thumb=await zixEncodeR2(small);

  }catch{}

  const response=await fetch(ZIX_R2+"/upload",{
    method:"POST",
    headers:{
      "Authorization":"Bearer "+data.session.access_token,
      "Content-Type":"application/json"
    },
    body:JSON.stringify({
      main:await zixEncodeR2(file),
      thumb
    })
  });

  const result=await response.json();

  if(!response.ok || !result.ok || !result.url)
    throw Error(result.error||"Falha no envio da foto.");

  if(new URL(result.url).origin!==ZIX_R2)
    throw Error("Resposta de armazenamento inválida.");

  return result.url;
}


function zixThumbnail(url){
  try{
    const u = new URL(url);
    if(u.origin===ZIX_R2 &&
       u.pathname.startsWith("/fotos/")){
      if(u.pathname.endsWith("-zix2.webp"))
        u.pathname=u.pathname.replace(
          /-zix2[.]webp$/,
          "-zix2-thumb.webp"
        );

      return u.href;
    }

    if(u.origin !== new URL(SUPABASE_URL).origin)
      return url;

    if(!u.pathname.startsWith(
      '/storage/v1/object/public/listing-images/'
    )) return url;

    if(!u.pathname.endsWith('-zix2.webp'))
      return url;

    u.pathname = u.pathname.replace(
      /-zix2[.]webp$/, '-zix2-thumb.webp'
    );

    return u.href;
  }catch{
    return url;
  }
}

function zixLoadThumbnail(img,original){
  const mini = zixThumbnail(original);

  img.loading = 'lazy';
  img.decoding = 'async';

  if(mini !== original){
    img.addEventListener('error',()=>{
      img.src = original;
    },{once:true});
  }

  img.src = mini;
}

function card(x,isMine=false){
  const c=el('article','card');
  if(x.category==='eletronicos' && /^SUBCATEGORIA:\s*Celulares e smartphones\b/im.test(x.description||''))c.classList.add('zix-phone-photo-pro');
  const url=safe(x.photos?.[0]);
  if(url){const img=el('img','cover');img.alt='Foto do anúncio';zixLoadThumbnail(img,url);c.append(img)}
  else c.append(el('div','placeholder',icon[x.category]||'📦'));
  const product = zixProductRead(x.description);

    if (product.stock === 'esgotado') {
        c.classList.add('zix-product-soldout');
        const badge = el(
            'span','zix-soldout-badge','ESGOTADO'
        );
        c.append(badge);
    }

    const body=el('div','cardbody');
  body.append(el('p','status','Código: '+(x.zix_code||x.id)),el('div','price',priceText(x)),el('h3','',x.title),el('p','muted',`${x.city} - ${x.state}`),el('span','chip',zpAdCategory(x)));
  if(isMine){
    const expired=x.zix_expires_at&&new Date(x.zix_expires_at).getTime()<=Date.now();
    body.append(el('p','status',expired?'Prazo vencido':x.status==='approved'?'Publicado':x.status==='pending'?'Aguardando aprovação':'Rejeitado'));
    if(x.zix_expires_at)body.append(el('p','muted','Vencimento: '+new Date(x.zix_expires_at).toLocaleString('pt-BR')));
    const del=el('button','danger','Excluir');del.type='button';
    del.onclick=async ev=>{ev.stopPropagation();if(!confirm('Excluir este anúncio?'))return;const {error}=await db.from('listings').delete().eq('id',x.id).eq('user_id',user.id);if(error)alert(error.message);else{await mine();await load()}};
    const edit=el('button','zix-edit-btn','✏️ Editar meu anúncio');edit.type='button';
    edit.onclick=ev=>{ev.stopPropagation();editListing(x)};
    const aviso=el('p','zix-edit-aviso','Ao editar, volta para aprovação.');
    body.append(aviso,del,edit);
  }
  if(isMine&&zixIsPublished(x))body.append(zixShareControls(x));
  else if(isMine)body.append(el('p','zix-share-pending','🔒 Link disponível após aprovação e enquanto o anúncio estiver ativo.'));
  if (zixProductLabels[product.condition]) {
        const badge = el(
            'span',
            'zix-condition-badge zix-condition-'
                + product.condition,
            zixProductLabels[product.condition]
        );
        body.append(badge);
    }

    c.append(body);
    c.onclick=()=>showDetail(x);
    return c;
}

async function load(append=false){const area=$('listing');if(!append){page=0;if(!area.querySelector('.zix-loading-card'))area.replaceChildren()}if(!db){area.replaceChildren();area.removeAttribute('aria-busy');msg('Conexão com Supabase indisponível. Verifique a internet e o arquivo config.js.');area.append(el('div','empty','Não foi possível carregar os anúncios.'));return}try{let q=db.from('listings').select('*').eq('status','approved').or('zix_expires_at.is.null,zix_expires_at.gt.'+new Date().toISOString());const term=$('term').value.trim().replace(/[%_,()]/g,''),city=$('city').value.trim().replace(/[%_,()]/g,'');if(term)q=q.ilike('title',`%${term}%`);if(city)q=q.ilike('city',`%${city}%`);if(cat)q=q.eq('category',cat);else if(zpGroup){const clause=zpGroupClause(zpGroup);if(clause)q=q.or(clause);}if(zpMin.value!==''&&Number.isFinite(Number(zpMin.value)))q=q.gte('price',Number(zpMin.value));if(zpMax.value!==''&&Number.isFinite(Number(zpMax.value)))q=q.lte('price',Number(zpMax.value));
if(zpSub){
    q=q.or(zpSubClause(zpSub).slice(3,-1));
}
if(cat==='alugueis'&&$('rentalKindFilter')?.value)q=q.ilike('description','TIPO DE ALUGUEL: '+$('rentalKindFilter').value+'%');const sort=$('sort').value;q=q.order(sort==='new'?'created_at':'price',{ascending:sort==='low'}).range(page*PAGE,page*PAGE+PAGE);const {data,error}=await q;if(error)throw error;if(!append)area.replaceChildren();area.removeAttribute('aria-busy');msg('');more=data.length>PAGE;data.slice(0,PAGE).filter((x,i,arr)=>arr.findIndex(y=>y.id===x.id)===i).forEach(x=>area.append(card(x)));if(!area.children.length)area.append(el('div','empty','Nenhum anúncio aprovado encontrado.'));$('moreBtn').hidden=!more}catch(e){area.querySelectorAll('.zix-loading-card').forEach(x=>x.remove());area.removeAttribute('aria-busy');msg('Erro ao carregar anúncios: '+e.message);$('moreBtn').hidden=true}}
async function mine(){const area=$('myListing');area.replaceChildren();$('mineHint').textContent=user?'Seus anúncios e seus respectivos status.':'Entre na sua conta para gerenciar seus anúncios.';if(!user||!db)return;const {data,error}=await db.from('listings').select('*').eq('user_id',user.id).order('created_at',{ascending:false});if(error){$('mineHint').textContent=error.message;return}(data||[]).forEach(x=>area.append(card(x,true)))}
function authUI(){ $('loginBtn').textContent=user?'Sair':'Entrar';mine() }
$('categories').replaceChildren(...cats.map(([key,emoji,name])=>{const b=el('button','category');b.type='button';b.append(el('b','',emoji),document.createTextNode(name));b.onclick=()=>{zpSub='';zpGroup='';cat=cat===key?'':key;document.querySelectorAll('.category').forEach(n=>n.classList.remove('active'));if(cat)b.classList.add('active');$('rentalFilter').hidden=cat!=='alugueis';$('rentalKindFilter').value='';load();$('anuncios').scrollIntoView({behavior:'smooth'})};return b}));
$('postCategory').replaceChildren(...cats.map(([key,,name])=>{const o=el('option','',name);o.value=key;return o}));
// Menu integrado ao app original, sem modificar os IDs de categoria do banco.
let zpSub='',zpGroup='';
// ZIX_CASCADE_V5
const zpBroad=new Set(['Carros','Motos','Caminhões','Peças e acessórios','Aluguéis']);
const zpGeneral={
 'Imóveis':[['imoveis','','Imóveis em geral']],
 'Celulares e eletrônicos':[['eletronicos','','Eletrônicos em geral']],
 'Casa e jardim':[['casa','','Casa e móveis em geral']],
 'Serviços':[['servicos','','Serviços em geral']],
 'Outros produtos':[['outros','','Outros em geral']]
};
const zpGroups=grupos.map(([name,base,icon,items])=>({name,items:[...items.map(([key,sub])=>({key,sub,name:sub})),...(zpGeneral[name]||[]).map(([key,sub,name])=>({key,sub,name}))]}));
const zpGroupByName=name=>zpGroups.find(g=>g.name===name);
const zpPair=(key,sub)=>JSON.stringify([key,sub]);
const zpSearchSub=item=>zpBroad.has(item.sub)?'':item.sub;
function zpFindGroup(key,sub,preferred=''){
 const match=g=>g?.items.some(i=>i.key===key&&(i.sub===sub||zpSearchSub(i)===sub));
 return (match(zpGroupByName(preferred))?zpGroupByName(preferred):zpGroups.find(match))||null;
}
function zpSubClauseOriginal(sub){
 const sf=sub.replace(/[%_,().]/g,'');
 const terms=zpTerms(sub);
 const legacy=terms.map(v=>'title.ilike.%'+v+'%').join(',');
 return 'or(description.ilike.%SUBCATEGORIA: '+sf+'%'+(legacy?',and(description.not.ilike.%SUBCATEGORIA:%,or('+legacy+'))':'')+')';
}

// ZIX_MARCAS_SIMPLES
const zixMarcas = {"Samsung": ["Samsung", "Galaxy"], "iPhone": ["iPhone"], "Xiaomi": ["Xiaomi"], "Redmi": ["Redmi"], "POCO": ["Poco"], "Motorola": ["Motorola", "Moto"], "Realme": ["Realme"], "Honor": ["Honor"], "Oukitel": ["Oukitel"], "Hotwav": ["Hotwav"], "Itel": ["Itel"], "Tecno": ["Tecno"], "Positivo": ["Positivo"]};

function zpSubClause(sub){
    if(Object.hasOwn(zixMarcas,sub)){
        const termos = zixMarcas[sub].map(
            v=>'title.ilike.%'+v+'%'
        ).join(',');

        return 'or(description.ilike.%SUBCATEGORIA: '+sub+
        '%,and(or(description.ilike.%SUBCATEGORIA: Celulares e smartphones%,description.not.ilike.%SUBCATEGORIA:%),or('+termos+')))';
    }

    if(sub==='Celulares e smartphones'){
        const geral=zpSubClauseOriginal(sub).slice(3,-1);
        const marcas=Object.keys(zixMarcas).map(
            v=>'description.ilike.%SUBCATEGORIA: '+v+'%'
        ).join(',');

        return 'or('+geral+','+marcas+')';
    }

    return zpSubClauseOriginal(sub);
}

function zpGroupClause(name){
 const g=zpGroupByName(name);if(!g)return '';
 const broad=new Set(g.items.filter(i=>!zpSearchSub(i)).map(i=>i.key));
 const clauses=[...broad].map(key=>'category.eq.'+key);
 for(const i of g.items){if(!broad.has(i.key)&&zpSearchSub(i))clauses.push('and(category.eq.'+i.key+','+zpSubClause(zpSearchSub(i))+')');}
 return clauses.join(',');
}
const zpRoot=$('zpCategories');
const zpQuick=$('zpQuick'),zpMenu=$('zpMenu'),zpGrid=$('zpMenuGrid');
function zpSelect(base,sub='',name='Todos os anúncios',btn=null,group=''){
 cat=base;zpSub=sub;zpGroup=group||zpFindGroup(base,sub)?.name||'';zpSyncSidebar(base,sub,zpGroup,name);
 document.querySelectorAll('#zpCategories button[aria-pressed]').forEach(x=>x.setAttribute('aria-pressed',String(x===btn)));
 $('rentalFilter').hidden=base!=='alugueis';$('rentalKindFilter').value='';
 $('zpFilterStatus').textContent=(base||zpGroup)?'Categoria: '+name:'';
 zpMenu.hidden=true;$('zpAll').setAttribute('aria-expanded','false');
 $('searchForm').requestSubmit();
}
const zpCategoryIcons={"Todos": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/></svg>", "Veículos": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M5 17H3v-6l3-6h12l3 6v6h-2\"/><path d=\"M3 11h18M7 17h10\"/><rect x=\"4\" y=\"15\" width=\"4\" height=\"5\" rx=\"1\"/><rect x=\"16\" y=\"15\" width=\"4\" height=\"5\" rx=\"1\"/><path d=\"M6 13h2m8 0h2\"/></svg>", "Imóveis": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M3 10 12 3l9 7\"/><path d=\"M5 9v12h14V9\"/><path d=\"M9 21v-8h6v8\"/></svg>", "Celulares e eletrônicos": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><rect x=\"6\" y=\"2\" width=\"12\" height=\"20\" rx=\"3\"/><path d=\"M10 18h4M10 5h4\"/></svg>", "Casa e jardim": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M5 12V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5\"/><path d=\"M5 12a2 2 0 0 0-4 0v5h22v-5a2 2 0 0 0-4 0v1H5z\"/><path d=\"M4 17v3m16-3v3\"/></svg>", "Serviços": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M14 6a6 6 0 0 0-7 8L2 19a2 2 0 0 0 3 3l5-6a6 6 0 0 0 8-7l-4 4-3-3z\"/></svg>", "Empregos": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><rect x=\"3\" y=\"7\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M8 7V4h8v3M3 12l9 3 9-3\"/><path d=\"M12 13v4\"/></svg>", "Pets": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><ellipse cx=\"5\" cy=\"9\" rx=\"2.2\" ry=\"3\"/><ellipse cx=\"10\" cy=\"5\" rx=\"2\" ry=\"3\"/><ellipse cx=\"15\" cy=\"5\" rx=\"2\" ry=\"3\"/><ellipse cx=\"20\" cy=\"9\" rx=\"2\" ry=\"3\"/><path d=\"M12 12c-3 0-7 5-7 7 0 3 4 3 7 1 3 2 7 2 7-1 0-2-4-7-7-7z\"/></svg>", "Informática e games": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M7 6h10c3 0 4 4 5 9 1 5-3 6-6 1H8c-3 5-7 4-6-1 1-5 2-9 5-9z\"/><path d=\"M7 9v6m-3-3h6\"/><circle cx=\"16\" cy=\"10\" r=\"1\"/><circle cx=\"19\" cy=\"13\" r=\"1\"/></svg>", "Outros produtos": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><path d=\"m12 2 10 5v10l-10 5-10-5V7z\"/><path d=\"m2 7 10 5 10-5M12 12v10M7 4.5l10 5\"/></svg>", "Todas as categorias": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M9 3v18m6-18v18M3 9h18M3 15h18\"/></svg>"};
const zpButton=(name,icon,fn)=>{const b=el('button','');b.type='button';if(icon){const i=el('span','',icon);i.setAttribute('aria-hidden','true');
    if(Object.prototype.hasOwnProperty.call(zpCategoryIcons,name)){
        i.innerHTML=zpCategoryIcons[name];
    }
    b.append(i);}b.append(document.createTextNode(name));b.onclick=fn;return b;};
zpQuick.replaceChildren();
const zpReset=zpButton('Todos','▦',()=>zpSelect(''));zpQuick.append(zpReset);
for(const [name,base,icon,items] of grupos){
 const sec=el('section');sec.append(el('h3','',name));
 if(['Veículos','Imóveis','Celulares e eletrônicos','Casa e jardim','Serviços','Outros produtos'].includes(name)){const labels={carros:'Todos os carros',imoveis:'Todos os imóveis à venda',eletronicos:'Todos os eletrônicos',casa:'Todos de casa e móveis',servicos:'Todos os serviços',outros:'Outros (categoria original)'};const b=zpButton(labels[base],null,()=>zpSelect(base,'',labels[base],b));b.setAttribute('aria-pressed','false');sec.append(b);}
 for(const [key,sub] of items){const b=zpButton(sub,null,()=>zpSelect(key,zpBroad.has(sub)?'':sub,sub,b,name));b.setAttribute('aria-pressed','false');sec.append(b);}
 zpGrid.append(sec);
}
for(const [name,base,icon] of grupos.filter(g=>['Veículos','Imóveis','Celulares e eletrônicos','Casa e jardim','Serviços','Empregos','Pets','Informática e games','Outros produtos'].includes(g[0])).sort((x,y)=>['Veículos','Imóveis','Celulares e eletrônicos','Casa e jardim','Serviços','Empregos','Pets','Informática e games','Outros produtos'].indexOf(x[0])-['Veículos','Imóveis','Celulares e eletrônicos','Casa e jardim','Serviços','Empregos','Pets','Informática e games','Outros produtos'].indexOf(y[0]))){
 const b=zpButton(name,icon,()=>{zpMenu.hidden=false;$('zpAll').setAttribute('aria-expanded','true');const heading=[...zpGrid.querySelectorAll('h3')].find(x=>x.textContent===name);heading?.scrollIntoView({block:'nearest'});});zpQuick.append(b);
}
const zpAll=zpButton('Todas as categorias','▦',()=>{zpMenu.hidden=!zpMenu.hidden;zpAll.setAttribute('aria-expanded',String(!zpMenu.hidden));});zpAll.id='zpAll';zpAll.setAttribute('aria-expanded','false');zpAll.setAttribute('aria-controls','zpMenu');zpQuick.append(zpAll);
zpQuick.removeAttribute('aria-busy');
zpRoot.addEventListener('keydown',e=>{if(e.key==='Escape'&&!zpMenu.hidden){zpMenu.hidden=true;zpAll.setAttribute('aria-expanded','false');zpAll.focus();}});
const zpPostBase=$('postCategory');
const zpOldCategoryLabel=zpPostBase.closest('label');
zpOldCategoryLabel.hidden=true;zpOldCategoryLabel.style.display='none';zpPostBase.required=false;
const zpPostGroup=el('select');zpPostGroup.id='zpPostGroup';zpPostGroup.required=true;
const zpPostGroupLabel=el('label','','Categoria');zpPostGroupLabel.append(zpPostGroup);
const zpSubField=el('label','','Subcategoria');const zpSubSelect=el('select');
zpSubSelect.name='zix_subcategory';zpSubSelect.id='zpPostSub';zpSubSelect.required=true;zpSubField.append(zpSubSelect);
zpOldCategoryLabel.after(zpPostGroupLabel,zpSubField);
zpPostGroup.add(new Option('Selecione uma categoria',''));for(const g of zpGroups)zpPostGroup.add(new Option(g.name,g.name));
let zpPostItems=[];
function zpPopulatePost(name){
 const g=zpGroupByName(name);zpPostItems=g?[...g.items]:[];
 zpSubSelect.replaceChildren(new Option(g?'Selecione uma subcategoria':'Escolha a categoria primeiro',''));
 for(const i of zpPostItems)zpSubSelect.add(new Option(i.name,zpPair(i.key,i.sub)));
 zpSubSelect.disabled=!g;
}
function zpPostItem(){return zpPostItems.find(i=>zpPair(i.key,i.sub)===zpSubSelect.value)||null;}
function zpApplyPost(){
 const i=zpPostItem();zpPostBase.value=i?i.key:'';
 zpPostBase.dispatchEvent(new Event('change',{bubbles:true}));
}
function zpResetPost(){zpPostGroup.value='';zpPopulatePost('');zpApplyPost();}
function zpRestorePost(key,sub){
 const g=zpFindGroup(key,sub)||zpGroups.find(g=>g.items.some(i=>i.key===key));
 if(!g){zpResetPost();return;}
 zpPostGroup.value=g.name;zpPopulatePost(g.name);
 let item=zpPostItems.find(i=>i.key===key&&i.sub===sub);
 if(!item){item={key,sub,name:sub||((label[key]||key)+' — categoria original')};zpPostItems.push(item);zpSubSelect.add(new Option(item.name,zpPair(key,sub)));}
 zpSubSelect.value=zpPair(item.key,item.sub);zpApplyPost();
}
zpPostGroup.addEventListener('change',()=>{zpPopulatePost(zpPostGroup.value);zpApplyPost();});
zpSubSelect.addEventListener('change',zpApplyPost);
$('postForm').addEventListener('reset',()=>queueMicrotask(()=>{if(!editingId)zpResetPost();}));
zpPostGroup.value='';zpPopulatePost('');zpPostBase.value='';

// Filtros recolhidos por padrão, sem duplicar a busca de cidade.

const zpFilters=$('zpPriceFilters');
const zpMin=$('zpMinPrice'),zpMax=$('zpMaxPrice');
const zpCity=$('zpFilterCity');
zpCity.value=$('city').value;
const zpCatSelect=$('zpFilterCategory');
const zpSideSub=$('zpFilterSubcategory');
const zpSideSubLabel=$('zpSubStatic');
zpCatSelect.replaceChildren();
zpCatSelect.add(new Option('Todas as categorias',''));for(const g of zpGroups)zpCatSelect.add(new Option(g.name,g.name));
function zpPopulateSide(name){
 const g=zpGroupByName(name);zpSideSub.replaceChildren(new Option(g?'Todas desta categoria':'Escolha a categoria primeiro',''));
 zpSideSub.disabled=!g;zpSideSubLabel.hidden=!g;zpSideSubLabel.style.display=g?'':'none';
 if(g)for(const i of g.items)zpSideSub.add(new Option(i.name,zpPair(i.key,i.sub)));
}
function zpSyncSidebar(key,sub,group,name){
 const g=zpGroupByName(group)||zpFindGroup(key,sub);zpCatSelect.value=g?.name||'';zpPopulateSide(zpCatSelect.value);
 if(g&&key){const i=g.items.find(i=>i.key===key&&i.sub===name&&zpSearchSub(i)===sub)||g.items.find(i=>i.key===key&&zpSearchSub(i)===sub);if(i)zpSideSub.value=zpPair(i.key,i.sub);}
}
zpPopulateSide('');
zpCity.addEventListener('input',()=>{$('city').value=zpCity.value});$('city').addEventListener('input',()=>{zpCity.value=$('city').value});
zpCatSelect.onchange=()=>{
 const name=zpCatSelect.value;zpPopulateSide(name);cat='';zpSub='';zpGroup=name;
 $('rentalFilter').hidden=true;$('rentalKindFilter').value='';$('zpFilterStatus').textContent=name?'Categoria: '+name:'';
 document.querySelectorAll('#zpCategories button[aria-pressed]').forEach(x=>x.setAttribute('aria-pressed','false'));
 load();
};
zpSideSub.onchange=()=>{
 const group=zpCatSelect.value,g=zpGroupByName(group);
 const i=g?.items.find(i=>zpPair(i.key,i.sub)===zpSideSub.value);
 if(i)zpSelect(i.key,zpSearchSub(i),i.name,null,group);
 else {cat='';zpSub='';zpGroup=group;$('rentalFilter').hidden=true;$('rentalKindFilter').value='';$('zpFilterStatus').textContent=group?'Categoria: '+group:'';load();}
};
$('zpClearAll').onclick=()=>{zpMin.value='';zpMax.value='';$('term').value='';$('city').value='';zpCity.value='';zpCatSelect.value='';$('zpPriceError').textContent='';zpSelect('');};

zpFilters.open=true;

$('zpApplyPrice').onclick=()=>{if(!zpMin.checkValidity()||!zpMax.checkValidity()||(zpMin.value!==''&&zpMax.value!==''&&Number(zpMin.value)>Number(zpMax.value))){$('zpPriceError').textContent='Confira os valores mínimo e máximo.';return;}$('zpPriceError').textContent='';$('searchForm').requestSubmit();};
$('zpClearPrice').onclick=()=>{zpMin.value='';zpMax.value='';$('zpPriceError').textContent='';$('searchForm').requestSubmit();};

const zixPriceInput=$('postForm').elements.namedItem('price');
const zixPriceLabel=document.createElement('label');
zixPriceLabel.style.cssText=
  'display:flex;align-items:center;gap:9px;font-weight:700;';
const zixPriceCheck=document.createElement('input');
zixPriceCheck.type='checkbox';
zixPriceCheck.style.cssText=
  'width:22px;height:22px;flex-shrink:0;';
zixPriceLabel.append(
  zixPriceCheck,
  document.createTextNode(' Preco a combinar')
);
zixPriceInput.closest('label').after(zixPriceLabel);
function syncPriceMode(){
  const servico=$('postCategory').value==='servicos';
  zixPriceLabel.hidden=!servico;
  if(!servico)zixPriceCheck.checked=false;
  const combinar=servico&&zixPriceCheck.checked;
  zixPriceInput.disabled=combinar;
  zixPriceInput.required=!combinar;
  if(combinar)zixPriceInput.value='';
  zixPriceInput.placeholder=combinar?'A combinar':'Valor em reais';
}
zixPriceCheck.addEventListener('change',syncPriceMode);
$('postCategory').addEventListener('change',syncPriceMode);
$('postForm').addEventListener(
  'reset',()=>setTimeout(()=>{
    if(!editingId){zixPriceCheck.checked=false;syncPriceMode();}
  },0)
);
syncPriceMode();
const rentalFields=$('zzRentalFields');function syncRental(){if(rentalFields)rentalFields.hidden=$('postCategory').value!=='alugueis'}$('postCategory').addEventListener('change',syncRental);$('postForm').addEventListener('reset',()=>setTimeout(syncRental,0));syncRental();
$('year').textContent=new Date().getFullYear();document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$('searchForm').onsubmit=e=>{e.preventDefault();load();location.hash='anuncios'};
$('sort').onchange=()=>load();$('rentalKindFilter').onchange=()=>load();$('moreBtn').onclick=()=>{page++;load(true)};
$('loginBtn').onclick=async()=>{if(user&&db){await db.auth.signOut();user=null;authUI();load()}else dialog('authDialog')};
$('postBtn').onclick=()=>{if(!db){alert('Conexão com Supabase indisponível.');return}if(!user){dialog('authDialog');return}resetEditor();syncRental();dialog('postDialog')};
$('authForm').onsubmit=async e=>{e.preventDefault();if(!db)return;const {error}=await db.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});$('authMsg').textContent=error?error.message:'Login realizado.';if(!error){$('authDialog').close();const {data}=await db.auth.getUser();user=data.user;authUI()}};
$('signupBtn').onclick=async()=>{if(!db)return;const {error}=await db.auth.signUp({email:$('email').value.trim(),password:$('password').value});$('authMsg').textContent=error?error.message:'Cadastro solicitado. Verifique seu e-mail se necessário.'};
// Conversão e prévia ANTES do upload; só a versão <= 3 MB vai ao Supabase.
const zixPhotoInput=$('postForm').querySelector('[name=photos]');
const zixPhotoInfo=$('postPhotoStatus'),zixPhotoPreview=$('postPhotoPreviews');
let zixPhotoRevision=0,zixPreviewUrls=[];
function zixClearPreviews(){zixPreviewUrls.forEach(u=>URL.revokeObjectURL(u));zixPreviewUrls=[];zixPhotoPreview?.replaceChildren();}
async function zixConvertFotos(files,revision){
 if(files.length>5)throw Error('Escolha no máximo 5 fotos.');
 const out=[];
 for(let i=0;i<files.length;i++){
  if(revision!==zixPhotoRevision)throw Error('Seleção de fotos alterada.');
  const file=files[i];
  if(zixPhotoInfo)zixPhotoInfo.textContent=`Otimizando foto ${i+1} de ${files.length}...`;
  const smaller=await window.ZixImageOptimizer.cached(file,{maxBytes:400000,maxInputBytes:30*1024*1024,maxDimension:1600,targetBytes:400000});
  if(smaller.size>400000)throw Error('Foto '+(i+1)+' excede 400 KB.');
  out.push(smaller);
 }
 return out;
}
let zixPrepared=null;
zixPhotoInput?.addEventListener('change',async()=>{
 const revision=++zixPhotoRevision,files=Array.from(zixPhotoInput.files||[]);
 zixClearPreviews();
 if(!files.length){zixPhotoInfo.textContent='Selecione até 5 fotos. Otimização automática para arquivos leves com boa qualidade.';zixPrepared=null;return;}
 const promise=zixConvertFotos(files,revision);zixPrepared={revision,promise};
 try{
  const photos=await promise;if(revision!==zixPhotoRevision)return;
  for(let i=0;i<photos.length;i++){
   const url=URL.createObjectURL(photos[i]);zixPreviewUrls.push(url);
   const fig=document.createElement('figure'),img=document.createElement('img'),cap=document.createElement('figcaption');
   img.src=url;img.alt='Prévia da foto '+(i+1);
   cap.textContent=window.ZixImageOptimizer.formatSize(files[i].size)+' → '+window.ZixImageOptimizer.formatSize(photos[i].size);
   fig.append(img,cap);zixPhotoPreview?.append(fig);
  }
  zixPhotoInfo.textContent=`${photos.length} foto(s) pronta(s). Arquivos otimizados para economizar espaço.`;
 }catch(err){if(revision===zixPhotoRevision)zixPhotoInfo.textContent='Erro na conversão: '+err.message;}
});
$('postForm').addEventListener('reset',()=>{
 ++zixPhotoRevision;zixPrepared=null;zixClearPreviews();
 if(zixPhotoInfo)zixPhotoInfo.textContent='Selecione até 5 fotos; redução automática do tamanho para upload.';
});
$('postForm').onsubmit=async e=>{e.preventDefault();if(!db||!user)return;const form=e.target,btn=form.querySelector('[type=submit]');btn.disabled=true;$('postMsg').textContent='Enviando...';try{const f=new FormData(form),files=Array.from(form.querySelector('[name=photos]').files);const selected=zpPostItem();if(!selected||selected.key!==f.get('category'))throw Error('Escolha a categoria e a subcategoria.');if(files.length>5)throw Error('Máximo de cinco fotos.');const optimized=(zixPrepared?.revision===zixPhotoRevision)?await zixPrepared.promise:await zixConvertFotos(files,zixPhotoRevision);
const photos=[];for(let i=0;i<optimized.length;i++){
 const file=optimized[i];
 if(zixPhotoInfo)zixPhotoInfo.textContent=`Enviando foto ${i+1} de ${optimized.length} (${window.ZixImageOptimizer.formatSize(file.size)})...`;
 photos.push(await zixUploadR2(file));
}const phone=String(f.get('phone')||'').replace(/\D/g,'');if(phone&&(phone.length<10||phone.length>15))throw Error('WhatsApp inválido.');let description=String(f.get('description')||'').trim();const zpValue=selected.sub||'';if(zpValue)description='SUBCATEGORIA: '+zpValue+'\n'+description;if(f.get('category')==='alugueis'){const type=String(f.get('rental_type')||''),period=String(f.get('rental_period')||'');if(!type||!period)throw Error('Informe o tipo e período do aluguel.');description=`TIPO DE ALUGUEL: ${type}\nPERÍODO: ${period}\nQUARTOS: ${f.get('rental_rooms')||'Não informado'}\nCAUÇÃO: ${f.get('rental_deposit')||'A combinar'}\n\n${description}`}description = zixProductEncode(description, f);
    const payload={user_id:user.id,title:String(f.get('title')).trim(),description,category:String(f.get('category')),price:Number(f.get('price')),city:String(f.get('city')).trim(),state:String(f.get('state')).trim().toUpperCase(),phone:phone||null,photos,status:'pending'};if(editingId){
  const {error}=await db.rpc('zix_edit_own_listing',{
    p_id:editingId,
    p_title:payload.title,
    p_description:payload.description,
    p_category:payload.category,
    p_price:payload.price,
    p_city:payload.city,
    p_state:payload.state,
    p_phone:payload.phone,
    p_photos:photos.length?photos:null
  });
  if(error)throw error;
  resetEditor();
  $('postDialog').close();
  await mine();
  await load();
  msg('Anúncio atualizado e enviado novamente para aprovação.');
}else{
  const {data:novo,error}=await db.from('listings')
    .insert(payload).select('id,zix_code').single();
  if(error)throw error;
  const result=$('postMsg');
  result.replaceChildren(document.createTextNode(
    'Anúncio salvo! Código: '+(novo.zix_code||novo.id)
    +'. Seu link já foi gerado e ficará público após a aprovação. '));
  const copy=el('button','zix-share-button zix-share-copy','📋 Copiar link do anúncio');
  copy.type='button';copy.onclick=()=>void zixCopyLink(novo);
  result.append(copy);
  form.reset();
  await mine();
}}catch(e){$('postMsg').textContent='Erro: '+e.message}finally{btn.disabled=false}};
// UI inicial funciona mesmo quando o provedor de módulos estiver indisponível.
async function init(){if(!SUPABASE_URL||!SUPABASE_ANON_KEY){await load();return}try{let lib;try{lib=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm')}catch{lib=await import('https://esm.sh/@supabase/supabase-js@2')}db=lib.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);db.auth.onAuthStateChange((_event,session)=>{user=session?.user||null;authUI()});const {data}=await db.auth.getUser();user=data.user;authUI()}catch(e){msg('Não foi possível iniciar a conexão: '+e.message)}await load();await zixOpenLinkedAd()}
init();



/* ZIX_SEARCH_PREVIEW_V2_A11Y */
(function zixSearchPreview(){

 const input = document.getElementById('term');
 const form = document.getElementById('searchForm');
 const city = document.getElementById('city');

 if(!input || !form) return;

 const wrapper = form.parentElement;
 const panel = document.createElement('section');

 panel.id = 'zixSearchPreview';
 panel.hidden = true;
 panel.setAttribute('aria-label','Sugestoes de anuncios');
 const live = document.createElement('div');
 live.id = 'zixSearchLive';
 live.setAttribute('role','status');
 live.setAttribute('aria-live','polite');
 live.setAttribute('aria-atomic','true');

 live.style.cssText =
   'position:absolute;width:1px;height:1px;' +
   'padding:0;margin:-1px;overflow:hidden;' +
   'clip:rect(0,0,0,0);white-space:nowrap;border:0;';

 wrapper.append(live,panel);

 const css = document.createElement('style');

 css.textContent = `
 #zixSearchPreview[hidden]{
   display:none!important;
 }
 .zix-search-open{
   z-index:10000!important;
   overflow:visible!important;
 }
 #zixSearchPreview{
   position:absolute;
   top:calc(100% + 5px);
   left:0;
   right:0;
   z-index:10001;
   background:var(--panel,#fff);
   color:var(--text,#142238);
   border:1px solid #9eafc2;
   border-radius:13px;
   box-shadow:0 12px 32px #0003;
   max-height:55vh;
   overflow:auto;
   padding:5px;
   box-sizing:border-box;
 }
 #zixSearchPreview .zix-result{
   display:flex!important;
   align-items:center;
   gap:12px;
   width:100%;
   text-align:left;
   border:0;
   border-bottom:1px solid #899bb333;
   border-radius:7px;
   background:transparent;
   color:inherit;
   padding:10px;
   cursor:pointer;
   box-sizing:border-box;
 }
 #zixSearchPreview .zix-result:hover,
 #zixSearchPreview .zix-result:focus-visible{
   background:#4288c51c;
 }
 #zixSearchPreview .zix-result-photo{
   width:64px;
   height:64px;
   flex:0 0 64px;
   object-fit:contain;
   background:white;
   border-radius:7px;
 }
 #zixSearchPreview .zix-result-info{
   flex:1;
   min-width:0;
   overflow-wrap:anywhere;
 }
 #zixSearchPreview strong{
   display:block;
   font-size:14px;
   line-height:1.35;
 }
 #zixSearchPreview .zix-result-price{
   display:block;
   color:#1680ce;
   font-weight:800;
   font-size:16px;
   margin-top:3px;
 }
 #zixSearchPreview small{
   display:block;
   font-size:11px;
   opacity:.8;
 }
 #zixSearchPreview .zix-search-all{
   display:block;
   width:100%;
   padding:12px;
   background:transparent;
   border:0;
   color:inherit;
   font-weight:700;
   cursor:pointer;
 }
 #zixSearchPreview .zix-search-status{
   padding:14px;
   font-size:14px;
 }
 @media(max-width:650px){
   #zixSearchPreview .zix-result-photo{
     width:55px;
     height:55px;
     flex-basis:55px;
   }
   #zixSearchPreview strong{
     font-size:13px;
   }
 }
 `;

 document.head.append(css);

 input.autocomplete = 'off';
 input.setAttribute('aria-controls',panel.id);
 input.removeAttribute('aria-expanded');

 let timer;
 let controller;
 let revision = 0;

 function open(){
   panel.hidden = false;
   wrapper.classList.add('zix-search-open');
 }

 function close(){
   revision++;
   clearTimeout(timer);

   if(controller) controller.abort();

   panel.hidden = true;
   panel.replaceChildren();
   wrapper.classList.remove('zix-search-open');

   live.textContent = '';
 }

 function status(text){
   const p = document.createElement('div');
   p.className = 'zix-search-status';
   p.textContent = text;
   live.textContent = text;
   panel.replaceChildren(p);
   open();
 }

 function clean(text){
   return String(text || '')
     .replace(/[^\p{L}\p{N}\s-]/gu,' ')
     .replace(/\s+/g,' ')
     .trim()
     .slice(0,100);
 }

 async function abrirAnuncio(id, rev){

   try{
     const {data,error} = await db
       .from('listings')
       .select('*')
       .eq('id',id)
       .eq('status','approved')
       .or(
         'zix_expires_at.is.null,zix_expires_at.gt.'+
         new Date().toISOString()
       )
       .maybeSingle();

     if(rev !== revision) return;

     if(error || !data){
       status('Anuncio indisponivel.');
       return;
     }

     close();
     showDetail(data);

   }catch(e){
     if(rev === revision){
       status('Nao foi possivel abrir o anuncio.');
     }
   }
 }

 function render(items,rev){

   if(rev !== revision) return;

   panel.replaceChildren();

   if(!items.length){
     status('Nenhum anuncio encontrado.');
     return;
   }

   for(const item of items){

     const row = document.createElement('button');
     row.type = 'button';
     row.className = 'zix-result';

     const foto = safe(item.photos?.[0]);

     if(foto){
       const img = document.createElement('img');
       img.className = 'zix-result-photo';
       img.alt = '';
       zixLoadThumbnail(img,foto);
       row.append(img);
     }

     const info = document.createElement('div');
     info.className = 'zix-result-info';

     const title = document.createElement('strong');
     title.textContent = item.title;

     const price = document.createElement('span');
     price.className = 'zix-result-price';
     price.textContent = priceText(item);

     const location = document.createElement('small');
     location.textContent =
       [item.city,item.state].filter(Boolean).join(' - ');

     info.append(title,price,location);
     row.append(info);

     row.onclick = ()=>abrirAnuncio(item.id,rev);

     panel.append(row);
   }

   const all = document.createElement('button');
   all.type = 'button';
   all.className = 'zix-search-all';
   all.textContent = 'Ver todos os resultados';

   all.onclick = ()=>{
     close();
     form.requestSubmit();
   };


   panel.append(all);

   live.textContent =
     items.length +
     ' sugestoes de anuncios disponiveis. ' +
     'Use as setas para navegar pelos resultados.';

   open();
 }

 async function buscar(rev){

   if(rev !== revision) return;

   const texto = clean(input.value);

   if(texto.length < 2){
     close();
     return;
   }

   if(!db){
     status('Conexao ainda indisponivel.');
     return;
   }

   controller = new AbortController();
   const signal = controller.signal;

   status('Buscando anuncios...');

   try{

     let query = db.from('listings')
       .select('id,title,price,city,state,category,photos')
       .eq('status','approved')
       .or(
         'zix_expires_at.is.null,zix_expires_at.gt.'+
         new Date().toISOString()
       );

     for(const word of texto.split(' ').slice(0,8)){
       query = query.ilike('title','%'+word+'%');
     }

     const cidade = clean(city?.value);

     if(cidade){
       query = query.ilike('city','%'+cidade+'%');
     }

     const {data,error} = await query
       .order('created_at',{ascending:false})
       .limit(6)
       .abortSignal(signal);

     if(rev !== revision || signal.aborted) return;

     if(error) throw error;

     render(data || [],rev);

   }catch(e){

     if(rev === revision && !signal.aborted){
       status('Busca indisponivel. Tente novamente.');
     }

   }
 }

 function agendar(){

   close();

   if(clean(input.value).length < 2) return;

   const rev = revision;

   timer = setTimeout(()=>buscar(rev),300);
 }

 input.addEventListener('input',agendar);
 input.addEventListener('focus',agendar);

 if(city){
   city.addEventListener('input',agendar);
 }

 form.addEventListener('submit',close);

 document.addEventListener('pointerdown',e=>{
   if(!panel.contains(e.target) && !form.contains(e.target)){
     close();
   }
 });

 input.addEventListener('keydown',e=>{
   if(panel.hidden) return;

   const buttons = Array.from(
     panel.querySelectorAll('button')
   );

   if(!buttons.length) return;

   if(e.key === 'ArrowDown'){
     e.preventDefault();
     buttons[0].focus();
   }

   if(e.key === 'ArrowUp'){
     e.preventDefault();
     buttons[buttons.length - 1].focus();
   }
 });

 panel.addEventListener('keydown',e=>{
   const buttons = Array.from(
     panel.querySelectorAll('button')
   );

   const current = buttons.indexOf(
     document.activeElement
   );

   if(current < 0) return;

   let next = current;

   if(e.key === 'ArrowDown'){
     next = (current + 1) % buttons.length;
   }else if(e.key === 'ArrowUp'){
     next = (current - 1 + buttons.length)
       % buttons.length;
   }else if(e.key === 'Home'){
     next = 0;
   }else if(e.key === 'End'){
     next = buttons.length - 1;
   }else{
     return;
   }

   e.preventDefault();
   buttons[next].focus();
 });

 document.addEventListener('keydown',e=>{
   if(e.key === 'Escape' && !panel.hidden){
     close();
     input.focus({preventScroll:true});
     close();
   }
 });

})();
