const get = id => document.getElementById(id)
const key = 'printastic360-opportunities-v1'
const status = get('status')
let editions = {}
try {
  editions = JSON.parse(localStorage.getItem(key) ?? '{}') ?? {}
} catch {
  // An unusable local archive must not prevent loading the latest edition.
}
const queryKey = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-PT')
const fields = ['name','supplier','country','url','season','idea','audience','buyPrice','sellPrice','recommendation']

function verifiedUrl(value) {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href
  } catch {
    return null
  }
  return null
}

const rules = [["Troféus", "trofe|trofeo|medalh|medall|galard", 1.5, "Clubes e associações", "Grava o emblema, o escalão e a data do torneio"], ["Agendas", "agend|cadern|cuaderno|bloco de notas", 1.2, "Empresas e professores", "Cria uma capa com iniciais e um grafismo da profissão"], ["Porta-chaves", "porta.chav|llavero|chaveiro", 0.45, "Escolas, clubes e eventos", "Combina o nome com uma pequena ilustração da turma ou equipa"], ["Natal", "bola.*natal|adorno.*navidad|enfeite.*natal", 0.7, "Famílias", "Cria um enfeite com nome e ano para a árvore"], ["Fotografia", "fotopain|fotopanel|ardosia|pizarra|moldura|azulejo|luminaria|almofada|cojin", 2.0, "Famílias e casais", "Combina uma fotografia com uma dedicatória e a data especial"], ["Jogos", "puzzle|quebra.cabe|domino", 1.5, "Famílias e escolas", "Transforma uma fotografia da turma num puzzle de final de ano"], ["Canecas", "caneca|taza|chavena", 1.0, "Famílias e professores", "Ilustra uma profissão com o nome e uma frase divertida"], ["Garrafas e copos", "garrafa|botella|copo|vaso termico", 1.2, "Clubes e empresas", "Aplica o emblema da equipa e um nome diferente em cada peça"], ["Têxtil", "camiset|t.shirt|avental|delantal|sweat|gorro|bone(s)?\\b", 2.0, "Equipas e comércio local", "Prepara um conjunto com logótipo à frente e nome nas costas"], ["Mochilas e sacos", "mochila|saco de algod|tote", 1.5, "Escolas e associações", "Aplica o símbolo do grupo e as iniciais de cada participante"], ["Escolar", "estojo|lancheira|marmita|graduad", 1.0, "Escolas e finalistas", "Combina o nome com a mascote da turma"], ["Cerimónias", "batizad|comunh|casamento|marcador de mesa", 0.8, "Famílias e organizadores de eventos", "Cria uma lembrança com monograma e data da cerimónia"], ["Madeira e acrílico", "madeira|madera|bambu|cortica|corcho|\\bmdf\\b|acrilic|tabua|placa", 1.5, "Empresas e eventos", "Prepara uma gravação com monograma e data comemorativa"]]
const deny = /telemov|telefone|movil|celular|smartphone|iphone|airpod|ipad|tablet|auricular|fones?\b|headphone|earbud|altifalante|altavoz|coluna de som|bluetooth|carregador|cargador|power.?bank|wireless|sem fios|usb|smartwatch|eletron|electron|samsung|xiaomi|capas?\b|fundas?\b|carcasa|impressora|impresora|prensa|tinta|maquina|papel |pelicula|bobina|resistencia|recambio|repuesto/
const family = name => {
  const key = queryKey(name || '')
  return !deny.test(key) && rules.find(r => new RegExp(r[1]).test(key))
}
const prefKey = key + '-focus'
let prefs = {likes:{},hidden:{},blocked:{}}
try { Object.assign(prefs,JSON.parse(localStorage.getItem(prefKey))) } catch {}
let stock=[],historyRows=[]
const idOf = item => item.local ? 'sku:'+item.sku : item.url
const redraw = () => selectEdition(get('edition').value)
window.addEventListener('message', e => {
  if(e.source!==parent || e.origin!==location.origin || e.data?.type!=='printastic-insights') return
  historyRows=e.data.history
  stock=e.data.stock.map(p=>({...p,local:true,buyPrice:p.cost==null?'Consultar ficha':p.cost+' €',image:p.photo||p.photoUrl}))
  redraw()
})
const now = new Date()
const today = Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())
const events = [[2,14,'São Valentim'],[3,19,'Dia do Pai'],[6,1,'Dia da Criança'],[6,15,'Final de aulas'],[9,15,'Regresso às aulas'],[12,25,'Natal']]
const campaigns=[]
for (const year of [now.getFullYear(),now.getFullYear()+1]){
  const may=Date.UTC(year,4,1)
  for(const [m,d,name] of [...events,[5,1+(7-new Date(may).getUTCDay())%7,'Dia da Mãe']]){
    const days=(Date.UTC(year,m-1,d)-today)/86400000
    if(days>=0 && days<=45) campaigns.push({name,days})
  }
}
get('calendar').textContent=campaigns.sort((a,b)=>a.days-b.days).map(c=>c.name+' · '+(c.days?'faltam '+c.days+' dias':'hoje')).join('   /   ') || 'Próximos 45 dias · Brindes de equipa e presentes personalizados'
function occasion(type){
  const targets={
    'Natal':['Natal','Fotografia','Canecas','Agendas','Madeira e acrílico'],
    'Dia do Pai':['Canecas','Porta-chaves','Madeira e acrílico','Têxtil'],
    'Dia da Mãe':['Fotografia','Canecas','Porta-chaves'],
    'São Valentim':['Fotografia','Jogos','Canecas'],
    'Regresso às aulas':['Escolar','Mochilas e sacos','Agendas','Garrafas e copos'],
    'Final de aulas':['Escolar','Troféus','Porta-chaves','Agendas'],
    'Dia da Criança':['Jogos','Escolar','Têxtil']
  }
  return campaigns.find(c=>targets[c.name]?.includes(type))?.name
}
function pool(date){
  const archive=get('mode').value
  const items=archive?Object.keys(editions).sort().flatMap(k=>editions[k]):editions[date]||[]
  return [...new Map([...items,...stock].filter(i=>family(i.name)).map(i=>[idOf(i),i])).values()]
}
function node(tag,text,container){
  const el=document.createElement(tag)
  el.textContent=text
  container.append(el)
  return el
}
const eur=n=>n.toLocaleString('pt-PT',{style:'currency',currency:'EUR'})
function pricing(card,item,estimate){
  const panel=node('details','',card)
  const summary=node('summary','Calcular preço',panel)
  const amount=item.buyPrice?.match(/\d+(?:[.,]\d+)?/)
  function input(label,value){
    const field=node('input','',node('label',label,panel))
    field.type='number'
    field.min='0'
    field.step='any'
    field.value=value
    return field
  }
  const buy=input('Compra por unidade (€)',item.local?item.cost??'':amount?.[0].replace(',','.')??'')
  const work=input('Personalização estimada (€)',item.personalization??estimate)
  const extra=input('Embalagem e portes por unidade (€)',Number(item.shipping||0)+Number(item.packing||0))
  const margin=input('Margem pretendida (%)',50)
  const result=node('p','',panel)
  node('p','Simulação por unidade. Confirma quantidades, portes e IVA antes de orçamentar. Usa valores na mesma base de IVA.',panel)
  function calculate(){
    const [a,b,c,m]=[buy,work,extra,margin].map(i=>i.valueAsNumber)
    const cost=a+b+c
    if(![a,b,c,m].every(n=>Number.isFinite(n)&&n>=0)||m>=100||!cost){
      summary.textContent='Completar custos para calcular a venda'
      result.textContent='Preenche os custos e indica uma margem inferior a 100%.'
      return
    }
    const price=Math.ceil(cost*100/(1-m/100)-1e-8)/100
    summary.textContent='Venda sugerida '+eur(price)+' · margem '+m+'%'
    result.textContent='Custo '+eur(cost)+' · lucro bruto estimado '+eur(price-cost)
  }
  panel.oninput=calculate
  calculate()
}
get('mode').onchange=()=>{
  get('edition').disabled=!!get('mode').value
  get('opportunity-search').value=''
  redraw()
}
function show(date) {
  const mode=get('mode').value
  const supplier=get('supplier').value
  const query=queryKey(get('opportunity-search').value.trim())
  const clients=new Map()
  for(const sale of historyRows){
    for(const type of new Set(sale.names.map(n=>family(n)?.[0]).filter(Boolean))){
      if(!sale.customer) continue
      if(!clients.has(type)) clients.set(type,new Map())
      const counts=clients.get(type)
      counts.set(sale.customer,(counts.get(sale.customer)||0)+1)
    }
  }
  const entries=[]
  for(const item of pool(date)){
    const [type,,estimate,audience,idea]=family(item.name)
    const id=idOf(item)
    const blocked=prefs.blocked[type], hidden=prefs.hidden[id], liked=prefs.likes[id]
    if(mode==='hidden'?!(blocked||hidden):blocked||hidden||(mode==='fav'&&!liked)) continue
    if(supplier && supplier!==item.supplier || !queryKey([item.name,type,idea,audience,item.supplier].join(' ')).includes(query)) continue
    const buyers=[...(clients.get(type)||[])].sort((a,b)=>b[1]-a[1])
    const score=(occasion(type)?3:0)+(liked?100:0)+(Object.values(prefs.likes).includes(type)?6:0)+Math.min(5,buyers.length)
    entries.push({item,id,type,estimate,audience,idea,buyers,liked,blocked,hidden,score})
  }
  get('results').replaceChildren(...entries.sort((a,b)=>b.score-a.score).map(({item,id,type,estimate,audience,idea,buyers,liked,blocked,hidden})=>{
    const card=document.createElement('article')
    const src=item.local && item.image?.startsWith('data:image/jpeg;base64,')?item.image:verifiedUrl(item.image)
    if(src){
      const img=node('img','',card)
      img.alt=''
      img.className='product-image'
      img.loading='lazy'
      img.referrerPolicy='no-referrer'
      img.onerror=()=>img.remove()
      img.src=src
    }
    node('small',type+' · '+item.supplier+(item.local?' · Catálogo próprio':''),card)
    node('h2',item.name,card)
    node('p',(occasion(type)?'Campanha de '+occasion(type)+' · ':'')+idea+'.',card)
    node('p','Público · '+audience,card)
    if(buyers.length) node('strong','Já compraram nesta categoria · '+buyers.slice(0,3).map(([name,n])=>name+' ('+n+')').join(', '),card)
    node('p','Compra · '+item.buyPrice,card)
    pricing(card,item,estimate)
    const post=node('details','',card)
    node('summary','Sugestão para o Facebook',post)
    const copy=node('textarea','',post)
    copy.value=(occasion(type)?occasion(type)+' · ':'')+'✨ '+item.name+' com um toque só teu! '+({Troféus:'Celebra as conquistas da tua equipa.',Agendas:'Começa cada página com o teu estilo.',Fotografia:'Dá vida à tua fotografia favorita.',Escolar:'Leva o teu nome para a escola.'}[type]||'Escolhe o nome ou o motivo e nós tratamos da personalização.')+' 💬 Envia-nos mensagem para pedir orçamento.\nPrintastic_AL · Se imaginas, criamos.'
    copy.setAttribute('aria-label','Texto para Facebook')
    if(verifiedUrl(item.url)){
      const link=node('a','Ver produto no fornecedor ↗',card)
      link.href=verifiedUrl(item.url)
      link.target='_blank'
      link.rel='noopener noreferrer'
    }
    const actions=node('div','',card)
    function action(text,fn,secondary=true){
      const button=node('button',text,actions)
      if(secondary) button.className='secondary'
      button.onclick=()=>{
        fn()
        show(date)
        try{localStorage.setItem(prefKey,JSON.stringify(prefs))}catch{status.textContent='Sem espaço para guardar preferências.'}
      }
    }
    if(mode==='hidden'){
      if(blocked) action('Recuperar categoria · '+type,()=>delete prefs.blocked[type])
      if(hidden) action('Recuperar produto',()=>delete prefs.hidden[id])
    }else{
      action(liked?'♥ Guardado':'♡ Tenho interesse',()=>{if(liked) delete prefs.likes[id];else prefs.likes[id]=type},false)
      action('Não me interessa',()=>{prefs.hidden[id]=true;delete prefs.likes[id]})
      action('Ocultar categoria · '+type,()=>{prefs.blocked[type]=true})
    }
    return card
  }))
  status.textContent=entries.length?entries.length+' produtos · primeiro os favoritos e as categorias com histórico':'Sem produtos para estes filtros.'
}
function refresh(date) {
  const dates = Object.keys(editions).sort().reverse()
  get('edition').replaceChildren(...dates.map(value => new Option(value, value)))
  get('edition').value = date
  get('opportunity-tools').hidden = false
  selectEdition(date)
}

function selectEdition(date) {
  const filter = get('supplier')
  const suppliers = [...new Set(pool(date).map(item => item.supplier))].sort()
  filter.replaceChildren(new Option('Todos os fornecedores', ''), ...suppliers.map(value => new Option(value)))
  show(date)
}

function saveEdition(text) {
  try {
    if (text.length > 200000) throw new Error('O relatório é demasiado grande.')
    const {date, items} = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ''))
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(items) || items.length > 16 ||
        !items.every(item => item && fields.every(field => typeof item[field] === 'string') &&
          ['PT','ES'].includes(item.country) && verifiedUrl(item.url)))
      throw new Error('Formato inválido. Usa o JSON da edição do Product Hunter.')
    const next = {...editions, [date]: items}
    try { localStorage.setItem(key, JSON.stringify(next)) } catch {}
    editions[date] = items
    refresh(date)
  } catch (error) {
    status.textContent = error instanceof SyntaxError ? 'Não consegui ler o JSON da edição.' : error.message
  }
}

get('edition').onchange = event => selectEdition(event.target.value)
get('supplier').onchange = () => show(get('edition').value)
get('opportunity-search').oninput = () => show(get('edition').value)
const latest = Object.keys(editions).sort().at(-1)
if (latest) refresh(latest)

async function loadDaily() {
  const indicator = get('automatic')
  try {
    const response = await fetch('https://raw.githubusercontent.com/jaca000/printastic-360/main/oportunidades-diarias.json', {
      cache: 'no-store', signal: AbortSignal.timeout(8000)
    })
    if (!response.ok) throw new Error('Edição indisponível')
    const report = await response.json()
    if (!Array.isArray(report.sources)) throw new Error('Edição inválida')
    saveEdition(JSON.stringify({ date: report.date, items: report.items }))
    const available = report.sources.filter(source => source.checked).map(source => source.supplier + (source.found != null ? ' (' + source.found + ')' : ''))
    const unavailable = report.sources.filter(source => !source.checked).map(source => source.supplier)
    indicator.textContent = 'Pesquisa automática · ' + report.date +
      ' · Verificados: ' + (available.join(', ') || 'nenhum') +
      (unavailable.length ? ' · Indisponíveis: ' + unavailable.join(', ') : '')
  } catch {
    indicator.textContent = 'Edição automática indisponível neste momento.'
  }
}
loadDaily()
