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

const rules = [["Animais","chapa.*(animal|cao|gato|mascota)|medalha.*(cao|gato)",null,"Clínicas veterinárias","Grava o nome e um contacto"],["Acessórios","broche|alfinete de peito",null,"Lojas de moda","Propõe uma edição de lapela com monograma"],["Bijuteria","pulseira|pulsera|pendente|colgante",null,"Casais e grupos","Grava uma data especial"],["Troféus", "trofe|trofeo|medalh|medall|galard", 1.5, "Clubes e associações", "Grava o emblema, o escalão e a data do torneio"], ["Agendas", "agend|cadern|cuaderno|bloco de notas", 1.2, "Empresas e professores", "Cria uma capa com iniciais e um grafismo da profissão"], ["Porta-chaves", "porta.chav|llavero|chaveiro", 0.45, "Escolas, clubes e eventos", "Combina o nome com uma pequena ilustração da turma ou equipa"], ["Natal", "bola.*natal|adorno.*navidad|enfeite.*natal", 0.7, "Famílias", "Cria um enfeite com nome e ano para a árvore"], ["Fotografia", "fotopain|fotopanel|ardosia|pizarra|moldura|azulejo|luminaria|almofada|cojin", 2.0, "Famílias e casais", "Combina uma fotografia com uma dedicatória e a data especial"], ["Jogos", "puzzle|quebra.cabe|domino", 1.5, "Famílias e escolas", "Transforma uma fotografia da turma num puzzle de final de ano"], ["Canecas", "caneca|taza|chavena", 1.0, "Famílias e professores", "Ilustra uma profissão com o nome e uma frase divertida"], ["Garrafas e copos", "garrafa|botella|copo|vaso termico", 1.2, "Clubes e empresas", "Aplica o emblema da equipa e um nome diferente em cada peça"], ["Têxtil", "camiset|t.shirt|avental|delantal|sweat|gorro|bone(s)?\\b", 2.0, "Equipas e comércio local", "Prepara um conjunto com logótipo à frente e nome nas costas"], ["Mochilas e sacos", "mochila|saco de algod|tote", 1.5, "Escolas e associações", "Aplica o símbolo do grupo e as iniciais de cada participante"], ["Escolar", "estojo|lancheira|marmita|graduad", 1.0, "Escolas e finalistas", "Combina o nome com a mascote da turma"], ["Cerimónias", "batizad|comunh|casamento|marcador de mesa", 0.8, "Famílias e organizadores de eventos", "Cria uma lembrança com monograma e data da cerimónia"], ["Madeira e acrílico", "madeira|madera|bambu|cortica|corcho|\\bmdf\\b|acrilic|tabua|placa", 1.5, "Empresas e eventos", "Prepara uma gravação com monograma e data comemorativa"]]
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
    if(days>=0 && days<=60) campaigns.push({name,days})
  }
}
get('calendar').textContent=campaigns.sort((a,b)=>a.days-b.days).map(c=>c.name+' · '+(c.days?'faltam '+c.days+' dias':'hoje')).join('   /   ') || 'Próximos 60 dias · Brindes de equipa e presentes personalizados'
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
  const mode=get('mode').value
  const archive=['fav','hidden'].includes(mode)
  const items=archive?Object.keys(editions).sort().flatMap(k=>editions[k]):editions[date]||[]
  const source=archive?[...items,...stock]:mode==='stock'?stock:items
  return [...new Map(source.filter(i=>family(i.name)).map(i=>[idOf(i),i])).values()]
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
  if(pack(item) && !item.local) node('p','Possível lote. Confirma o preço por unidade na ficha.',panel)
  const amount=pack(item)?null:item.buyPrice?.match(/\d+(?:[.,]\d+)?/)
  function input(label,value){
    const field=node('input','',node('label',label,panel))
    field.type='number'
    field.min='0'
    field.step='any'
    field.value=value
    return field
  }
  const buy=input('Compra por unidade (€)',item.local?item.cost??'':amount?.[0].replace(',','.')??'')
  const work=input('Personalização estimada (€)',item.personalization??'')
  const extra=input('Embalagem e portes por unidade (€)',Number(item.shipping||0)+Number(item.packing||0))
  const margin=input('Margem pretendida (%)',50)
  const qty=input(item.unit==='meter'?'Metros':'Quantidade',1)
  const result=node('p','',panel)
  node('p','Simulação por unidade. Confirma quantidades, portes e IVA antes de orçamentar. Usa valores na mesma base de IVA.',panel)
  function calculate(){
    const [a,b,c,m]=[buy,work,extra,margin].map(i=>i.valueAsNumber)
    const cost=a+b+c
    if(![a,b,c,m].every(n=>Number.isFinite(n)&&n>=0)||m>=100||!cost||!(qty.valueAsNumber>0)||!Number.isFinite(qty.valueAsNumber)){
      summary.textContent='Completar custos para calcular a venda'
      result.textContent='Preenche os custos e indica uma margem inferior a 100%.'
      return
    }
    const price=Math.ceil(cost*100/(1-m/100)-1e-8)/100
    summary.textContent='Venda sugerida '+eur(price)+' · margem '+m+'%'
    result.textContent='Custo '+eur(cost)+' · lucro bruto estimado '+eur(price-cost)+' · investimento total '+eur(cost*qty.valueAsNumber)+' · lucro do lote '+eur((price-cost)*qty.valueAsNumber)
  }
  panel.oninput=calculate
  calculate()
}
get('mode').onchange=()=>{
  get('edition').disabled=['fav','hidden','stock','make','trends'].includes(get('mode').value)
  get('supplier').parentElement.hidden=['make','trends'].includes(get('mode').value)
  get('opportunity-search').value=''
  redraw()
}
const offers=[
  [/chapa.*(animal|cao|gato|mascota)|medalha.*(cao|gato)/,'xTool F2 em metal compatível','Baixa','Apresenta a clínicas veterinárias um expositor com duas amostras e opção de gravação por pedido.','Um nome à frente e o teu contacto atrás. Pede a chapa personalizada para o teu companheiro.'],
  [/broche|alfinete de peito/,'xTool F2 em base metálica compatível','Média','Apresenta uma coleção de iniciais a lojas de acessórios. Valida primeiro a área gravável.','Um monograma na lapela para dar um toque teu ao casaco. Escolhe as iniciais.'],
  [/pulseira|pulsera|pendente|colgante|medalha.*inox/,'xTool F2','Média','Uma data gravada em cada peça para casais ou grupos. Mostra uma prova antes da série.','Que data queres levar contigo? Gravamos o teu dia especial numa peça só tua.'],
  [/trofe|medalh|galard/,'Laser CO₂ em madeira ou acrílico compatível','Média','Propõe ao clube um conjunto por escalão com o emblema e a data da prova.','O próximo torneio merece um prémio com a identidade do teu clube. Quantas equipas vão participar?'],
  [/placa|mdf|acrilic|madeira|bambu|cortica/,'Laser em madeira sem revestimento ou DTF UV em superfície lisa','Média','Vende uma série com logótipo a alojamentos locais. Apresenta uma prova com a marca antes de produzir.','Recebe os hóspedes com um detalhe feito para o teu alojamento. Envia-nos o teu logótipo para uma proposta.'],
  [/porta.chav|llavero|chaveiro/,'DTF UV em base lisa ou gravação em metal compatível','Baixa','Oferece a oficinas um lote com contacto para assistência. Pede o número de entregas mensais.','Cada entrega de chaves pode levar o contacto da tua oficina. Pede uma proposta para o próximo lote.'],
  [/garrafa|botella|copo/,'DTF UV em superfície exterior lisa','Média','Propõe uma série por equipa com nomes individuais. Reserva uma zona livre junto à boca.','Uma equipa, um emblema e um nome em cada peça. Quantos atletas tens no plantel?'],
  [/t.shirt|camiset|sweat|avental|delantal/,'DTF têxtil','Baixa','Apresenta a restaurantes um conjunto por funcionário com o logótipo e reposição por tamanho.','Uniformiza a tua equipa com o teu logótipo. Envia-nos os tamanhos para receberes uma proposta.'],
  [/agenda|cadern|cuaderno|bloco de notas/,'DTF UV em capa rígida lisa','Baixa','Sugere às empresas um kit de integração com o nome do novo colaborador na capa.','Um primeiro dia com o nome de quem chega. Personalizamos os cadernos da tua equipa.'],
  [/moldura|fotopain|ardosia|azulejo|puzzle|caneca|taza|almofada/,'Sublimação em base preparada','Média','Mostra uma prova com fotografia e data a fotógrafos que vendem packs de sessão.','Uma fotografia que sai do telemóvel e passa a fazer parte da tua casa. Escolhe o teu momento.'],
  [/mochila|estojo|lancheira|saco de algod/,'DTF têxtil em tecido compatível ou UV em base rígida','Média','Propõe uma encomenda de turma com uma ilustração comum e identificação individual.','Um desenho para a turma inteira e um nome diferente em cada peça. Fala connosco para uma proposta de grupo.']
]
function proposal(item){
  const n=queryKey(item.name)
  if(/palhinha|talheres|abridor|descapsulador|toalha.*estojo|nfc|carregador|cabo usb/.test(n)) return
  return offers.find(([pattern])=>pattern.test(n))
}
function commercial(item,type,buyers,liked){
  const offer=proposal(item)
  const price=/\d/.test(item.buyPrice||'') && !pack(item)
  const evidence=[
    [offer?25:0,'aplicação comercial definida'],
    [Math.min(30,buyers.length*10),'clientes com compras na categoria'],
    [occasion(type)?15:0,'campanha próxima'],
    [price?15:0,'preço indicado'],
    [liked||Object.values(prefs.likes).includes(type)?10:0,'preferências'],
    [matchTrend(item.name)?5:0,'tema presente num relatório consultado hoje']
  ].filter(([n])=>n)
  return {offer,score:evidence.reduce((s,[n])=>s+n,0),why:evidence.map(([n,t])=>t+' +'+n).join(' · ')}
}
function pack(item){return /(?:\bx\s*\d{2,}|\d+\s*(?:uds|unidades|pcs|peças)|pack|lote)/i.test(item.name)}
const themes={
  friends:['Presentes personalizados entre amigos',/porta.chav|llavero|pulseira/,'Porta-chaves a pares','Grava duas metades de uma ilustração em MDF. Mostra o par montado e vende o conjunto com dois nomes.','Laser CO₂ · grupos de amigos'],
  pets:['Pesquisas de recordações de animais',/placa.*animal|retrato.*animal|memorial/,'Retrato de estimação em ardósia','Propõe a clínicas veterinárias uma amostra com silhueta e nome. Aceita pedidos por fotografia, sem criar stock de peças acabadas.','Sublimação · clínicas e famílias'],
  craft:['Atividades de expressão manual',/kit.*(pint|mdf)|figura.*mdf/,'Kit de pintura com nome','Corta figuras de MDF para uma oficina de férias. Envia às associações uma proposta por participante, com tintas orçamentadas à parte.','Laser · associações e escolas'],
  table:['Renda na decoração de mesa',/marcador de mesa|argola.*guardanapo/,'Argolas de guardanapo com recorte rendilhado','Mostra a uma quinta de eventos uma amostra com as iniciais dos noivos. Confirma a resistência do recorte antes da série.','Laser CO₂ · casamentos'],
  jewel:['Bijuteria vintage',/broche|alfinete de peito/,'Broche com monograma','Apresenta três estilos de iniciais a uma loja de acessórios. Valida primeiro a gravação no metal escolhido.','xTool F2 · lojas de moda'],
  bird:['Bijuteria com motivos de aves',/pendente|colgante/,'Pendente com a ave da região','Propõe a lojas de turismo rural uma pequena série de silhuetas originais inspiradas na fauna do Alentejo.','xTool F2 · turismo rural'],
  game:['Noites de puzzles',/puzzle/,'Puzzle com fotografia de família','Faz uma prova digital a partir de uma fotografia. Propõe a fotógrafos uma opção extra para as sessões de família.','Sublimação · fotógrafos'],
  paper:['Encontros de escrita criativa',/caderno|cuaderno|agenda/,'Caderno para workshops','Apresenta ao organizador uma capa com a marca do evento e o nome de cada participante. Pede a lista de inscrições antes de produzir.','DTF UV em capa lisa · formadores'],
  paint:['Kits de festas de pintura',/avental|delantal/,'Aventais para festas de pintura','Mostra a espaços de festas um avental com nome e uma ilustração original. Propõe um conjunto por aniversário.','DTF têxtil · festas infantis'],
  tabletop:['Acessórios para jogos de mesa',/tabuleiro|jogo de mesa/,'Organizadores para noites de jogos','Corta tabuleiros com divisórias em MDF. Testa uma unidade com as peças do cliente antes de propor o lote a um clube de jogos.','Laser · clubes e cafés']
}
let signals=[]
const matchTrend=name=>signals.find(s=>!s.cached && themes[s.topic][1].test(queryKey(name)))
function sourceLink(card,s){
  const metric={saves:'guardados',searches:'pesquisas','outbound clicks':'cliques externos',etsy:'variação indicada pelo Etsy'}[s.metric]
  node('p',themes[s.topic][0]+' · +'+s.growth.toLocaleString('pt-PT')+'% · '+metric,card)
  const a=node('a',s.source+' · '+s.report+(s.cached?' · última leitura válida':'')+' ↗',card)
  a.href=s.url
  a.target='_blank'
  a.rel='noopener noreferrer'
}
function trend(card,name){
  const signal=matchTrend(name)
  if(signal) sourceLink(card,signal)
}
function trendView(query){
  const cards=[]
  for(const s of signals){
    const [theme,pattern,title,pitch,tool]=themes[s.topic]
    if(!queryKey([theme,title,pitch,tool,s.source].join(' ')).includes(query)) continue
    const card=document.createElement('article')
    node('small',tool,card)
    node('h2',title,card)
    node('p',pitch,card)
    const base=stock.find(p=>p.free>0 && pattern.test(queryKey(p.name)))
    if(base) node('strong','Base a confirmar · '+base.name+' · '+base.free+' livres',card)
    sourceLink(card,s)
    cards.push(card)
  }
  get('results').replaceChildren(...cards)
  status.textContent=cards.length?'Inspiração internacional · os valores pertencem aos relatórios originais. Não medem vendas em Portugal nem a variação diária.':'Sem tendências verificadas para esta pesquisa.'
}
async function loadSignals(){
  const info=get('signal-info')
  try{
    const response=await fetch('https://raw.githubusercontent.com/jaca000/printastic-360/main/tendencias.json',{cache:'no-store',signal:AbortSignal.timeout(10000)})
    if(!response.ok) throw Error()
    const data=await response.json()
    const topics=new Set(),messages=[]
    for(const [source,host] of [['Etsy','community.etsy.com'],['Pinterest','newsroom.pinterest.com']]){
      const d=data[source]
      const age=(today-Date.parse(d?.updated))/86400000
      const cached=!d?.ok || age>0
      messages.push(source+' · '+(age>=0&&age<=7?(cached?'última leitura válida ':'consultado ')+d.updated:'indisponível'))
      if(!(age>=0&&age<=7)) continue
      for(const s of d.signals){
        if(!Object.hasOwn(themes,s.topic)||topics.has(s.topic)||!Number.isInteger(s.growth)||!verifiedUrl(s.url)||new URL(s.url).hostname!==host) continue
        topics.add(s.topic)
        signals.push({...s,source,cached})
      }
    }
    info.textContent=messages.join('  /  ')
    get('opportunity-tools').hidden=false
  }catch{info.textContent='Tendências temporariamente indisponíveis.'}
}
function workshop(query){
  const projects=[
    [/chapa.*(animal|cao|gato|mascota)|medalha.*(cao|gato)/,'Chapa de identificação animal','xTool F2 em metal compatível','Clínicas veterinárias','Mostra uma amostra com nome e contacto fictício para venda ao balcão.'],
    [/broche|alfinete de peito/,'Monograma de lapela','xTool F2 em metal compatível','Lojas de acessórios','Apresenta uma inicial gravada e recolhe pedidos antes de produzir uma série.'],
    [/\bmdf\b|placa.*madeira/,'Placa de balcão com QR para avaliações','Laser díodo ou CO₂','Restaurantes e alojamentos','Grava um código por estabelecimento e testa a leitura com dois telemóveis antes da entrega.'],
    [/acrilico|acrilica/,'Marcadores de mesa com nomes','Laser CO₂ para PMMA confirmado','Quintas de eventos','Propõe uma amostra com a tipografia do convite e um preço por mesa.'],
    [/pulseira|pendente|medalha.*inox/,'Joia com coordenadas de um lugar especial','xTool F2','Casais','Confirma as coordenadas com o cliente e testa o contraste numa peça de amostra.'],
    [/t.shirt|sweat|avental/,'Fardamento com reposição individual','DTF têxtil','Comércio local','Envia uma prova com o logótipo ao peito e recolhe a lista de tamanhos.'],
    [/garrafa|lancheira/,'Kit de equipa numerado','DTF UV em exterior liso','Clubes','Mostra ao treinador um exemplar com nome, número e emblema.'],
    [/caneca|azulejo|almofada/,'Recordação com desenho de criança','Sublimação em base preparada','Escolas e famílias','Digitaliza um desenho original e mostra uma prova aos pais antes de abrir inscrições.']
  ]
  const cards=[]
  for(const [pattern,title,tool,target,pitch] of projects){
    const base=stock.filter(p=>p.free>0 && pattern.test(queryKey(p.name))).sort((a,b)=>b.free-a.free)[0]
    if(!base || !queryKey([title,tool,base.name,target].join(' ')).includes(query)) continue
    const card=document.createElement('article')
    node('small',tool,card)
    node('h2',title,card)
    node('strong',base.name+' · '+base.free+(base.unit==='meter'?' m':' un.')+' livres após reservas',card)
    node('p',target+' · '+pitch,card)
    node('p','Confirma material, dimensões e consumíveis antes de produzir.',card)
    trend(card,base.name)
    pricing(card,base)
    cards.push(card)
  }
  get('results').replaceChildren(...cards)
  status.textContent=cards.length?cards.length+' projetos com base em stock':'Sem materiais compatíveis com stock livre para esta pesquisa.'
}

function uniqueCategories(entries){
  const known=new Set(stock.flatMap(i=>[i.url,queryKey(i.name.trim())]).filter(Boolean))
  for(const sale of historyRows) for(const n of sale.names) if(n) known.add(queryKey(n.trim()))
  const seen=new Set()
  return entries.filter(({type,item})=>{
    if(item.local || known.has(item.url) || known.has(queryKey(item.name.trim())) || seen.has(type)) return false
    seen.add(type)
    return true
  })
}
function show(date) {
  const mode=get('mode').value
  const supplier=get('supplier').value
  const query=queryKey(get('opportunity-search').value.trim())
  if(mode==='trends') return trendView(query)
  if(mode==='make') return workshop(query)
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
    const {score,offer,why}=commercial(item,type,buyers,liked)
    if(!mode && (!offer || score<45 || item.recent || (!buyers.length && !matchTrend(item.name) && !occasion(type) && !liked && !Object.values(prefs.likes).includes(type) && !/trofe|pulseira|broche|medalh|chapa|placa|acrilic|mdf/.test(queryKey(item.name))))) continue
    entries.push({item,id,type,estimate,audience,idea,buyers,liked,blocked,hidden,score,offer,why})
  }
  entries.sort((a,b)=>b.score-a.score)
  const shown=mode?entries:uniqueCategories(entries)
  get('results').replaceChildren(...shown.map(({item,id,type,estimate,audience,idea,buyers,liked,blocked,hidden,score,offer,why})=>{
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
    if(offer){
      node('strong',score+'/100 · '+offer[1]+' · dificuldade '+offer[2].toLowerCase(),card)
      node('p',offer[3],card)
      trend(card,item.name)
      const breakdown=node('details','',card)
      node('summary','Como foi calculada a prioridade?',breakdown)
      node('p',why,breakdown)
    }else node('p','Público · '+audience,card)
    if(buyers.length) node('strong','Já compraram nesta categoria · '+buyers.slice(0,3).map(([name,n])=>name+' ('+n+')').join(', '),card)
    node('p','Compra · '+item.buyPrice,card)
    pricing(card,item,estimate)
    const post=node('details','',card)
    node('summary','Sugestão para o Facebook',post)
    const copy=node('textarea','',post)
    copy.value=(occasion(type)?occasion(type)+' · ':'')+'✨ '+item.name+' com um toque só teu! '+({Troféus:'Celebra as conquistas da tua equipa.',Agendas:'Começa cada página com o teu estilo.',Fotografia:'Dá vida à tua fotografia favorita.',Escolar:'Leva o teu nome para a escola.'}[type]||'Escolhe o nome ou o motivo e nós tratamos da personalização.')+' 💬 Envia-nos mensagem para pedir orçamento.\nPrintastic_AL · Se imaginas, criamos.'
    if(offer) copy.value=item.name+' · '+offer[4]+'\nPrintastic_AL · Se imaginas, criamos.'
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
  status.textContent=shown.length?shown.length+(mode?' produtos':' ideias · uma por categoria · sem artigos do catálogo próprio'):(mode||query||supplier?'Sem produtos para estes filtros.':'Sem descobertas qualificadas nesta edição. Consulta O que posso fabricar hoje? para aproveitar o stock.')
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
    for(const item of items){
      if(item.name.includes('Ã')){
        try { item.name=decodeURIComponent(escape(item.name)) } catch {}
      }
    }
    for(const i of items){
      i.recent=Object.entries(editions).some(([d,rows])=>d<date && Date.parse(date)-Date.parse(d)<30*86400000 && rows.some(r=>r.url===i.url || queryKey(r.name)===queryKey(i.name)))
    }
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
get('open-signals').onclick=()=>{
  get('opportunity-tools').hidden=false
  get('mode').value='trends'
  get('mode').onchange()
}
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
Promise.all([loadDaily(),loadSignals()]).then(()=>show(get("edition").value))
