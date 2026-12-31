const celebrate_new_year_countdown=(()=>{// Generated from Q.2027.NEW_YEAR_CELEBRATION@V0001 (GENERAL contract, operation
// celebrate_new_year_countdown) per CODE_GENERATION@V0001. The contract is the
// sole semantic authority; this code is its pure function.

                              
                     
                      
 

                                                   
                       
                                 
 

                                                    
                                                                  
                                                                                     
                       
                               
                               
                                
 

class StableError extends Error {
  code        ;
  constructor(code        , message        ) {
    super(message);
    this.code = code;
  }
}

const TIME_ZONE = "America/New_York";
// Target moment as a New York wall-clock reading: 2027-01-01 00:00:00.
const TARGET_WALL_MS = Date.UTC(2027, 0, 1, 0, 0, 0);
const FIRST_DAY_WALL_MS = Date.UTC(2027, 0, 1, 0, 0, 0);

function newYorkWallMs(instant      )         {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type        ) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
}

async function celebrate_new_year_countdown(
  request                                  ,
)                                             {
  const instant = new Date(request?.current_time ?? "");
  if (Number.isNaN(instant.getTime())) {
    throw new StableError("CURRENT_TIME_UNAVAILABLE", "The current time could not be determined; the countdown refuses and never guesses a time.");
  }
  const wallMs = newYorkWallMs(instant);
  const reviewEntries = request.review_entries ?? [];
  if (wallMs < TARGET_WALL_MS) {
    const remainingMs = TARGET_WALL_MS - wallMs;
    const totalSeconds = Math.floor(remainingMs / 1000);
    return {
      countdown_state: "BEFORE_TARGET",
      remaining_time: {
        days: Math.floor(totalSeconds / 86400),
        hours: Math.floor((totalSeconds % 86400) / 3600),
        minutes: Math.floor((totalSeconds % 3600) / 60),
        seconds: totalSeconds % 60,
      },
      fireworks_triggered: false,
      review_entries: reviewEntries,
    };
  }
  const dayOf2027 = Math.floor((wallMs - FIRST_DAY_WALL_MS) / 86400000) + 1;
  const atTarget = wallMs - TARGET_WALL_MS < 1000;
  return {
    countdown_state: atTarget ? "AT_TARGET" : "AFTER_TARGET",
    day_of_2027: dayOf2027,
    celebration_message: "Happy New Year 2027",
    fireworks_triggered: true,
    review_entries: reviewEntries,
  };
}
;return celebrate_new_year_countdown})();
const keep_new_year_wishes_and_greetings=(()=>{// Generated from Q.2027.NEW_YEAR_CELEBRATION@V0001 (GENERAL contract, operation
// keep_new_year_wishes_and_greetings) per CODE_GENERATION@V0001. The contract is
// the sole semantic authority; this code is its pure function.

                                                                                      
                                            

                             
                           
               
                      
                    
                         
                   
 

                                 
                           
                   
                       
                        
                      
 

                                                     

                              
                                                                                    
                                                                               
                                                                                     
                       
                          
 

                               
                           
                         
                            
                      
 

class StableError extends Error {
  code        ;
  constructor(code        , message        ) {
    super(message);
    this.code = code;
  }
}

function requireText(value                    , person                    )       {
  if (!value || value.trim() === "") {
    throw new StableError("RECORD_TEXT_EMPTY", "A wish or greeting with an empty text is refused and not kept.");
  }
  if (!person || person.trim() === "") {
    throw new StableError("RECORD_PERSON_MISSING", "A wish or greeting without the name of its person is refused and not kept.");
  }
}

async function keep_new_year_wishes_and_greetings(
  request             ,
  store               = [],
)                        {
  const nextStore = [...store];
  switch (request.action) {
    case "RECORD_WISH": {
      requireText(request.wish?.wish_text, request.wish?.person_name);
      const record             = {
        record_reference: `wish-${nextStore.filter((r) => r.kind === "WISH").length + 1}`,
        kind: "WISH",
        person_name: request.wish .person_name ,
        wish_text: request.wish .wish_text ,
        category: request.wish?.category ?? "other",
        state: "OPEN",
      };
      nextStore.push(record);
      return { kept_record: record, store: nextStore };
    }
    case "RECORD_GREETING": {
      requireText(request.greeting?.greeting_text, request.greeting?.addressed_to);
      const record                 = {
        record_reference: `greeting-${nextStore.filter((r) => r.kind === "GREETING").length + 1}`,
        kind: "GREETING",
        addressed_to: request.greeting .addressed_to ,
        greeting_text: request.greeting .greeting_text ,
        sender_name: request.greeting?.sender_name ?? "",
      };
      nextStore.push(record);
      return { kept_record: record, store: nextStore };
    }
    case "LIST_RECORDS": {
      const records = request.person_name
        ? nextStore.filter((r) => (r.kind === "WISH" ? r.person_name : r.addressed_to) === request.person_name)
        : nextStore;
      return { records, store: nextStore };
    }
    case "MARK_WISH_ACHIEVED": {
      const idx = nextStore.findIndex((r) => r.kind === "WISH" && r.record_reference === request.wish_reference);
      if (idx < 0) {
        throw new StableError("WISH_NOT_FOUND", "Marking a wish that does not exist is refused and reported.");
      }
      const updated             = { ...(nextStore[idx]              ), state: "ACHIEVED" };
      nextStore[idx] = updated;
      return { updated_wish: updated, store: nextStore };
    }
  }
}
;return keep_new_year_wishes_and_greetings})();
const config={"subject":"Q.2027.NEW_YEAR_CELEBRATION.WANG_FAMILY@V0001","family":"Wang Family","members":["Zhongbo Wang","Xiaoyi Qi","Lucas Wang","Aiden Wang"],"ops":["celebrate_new_year_countdown","keep_new_year_wishes_and_greetings"],"regions":{"标题区":"masthead","导航区":"members","工作区":"celebration","汇总区":"records","停靠区":"hidden","工具区":"hidden"}};
const region=role=>document.querySelector('[data-region="'+Object.keys(config.regions).find(k=>config.regions[k]===role)+'"]')
const main=region('celebration'),records=region('records')
records.hidden=false
function add(parent,tag,text='',props={}){
 const el=Object.assign(document.createElement(tag),{textContent:text},props)
 parent.append(el)
 return el
}
const key=config.subject
const load=()=>JSON.parse(localStorage.getItem(key)??'[]')
const keep=keep_new_year_wishes_and_greetings
const clock=celebrate_new_year_countdown
const formats={wish:'新年愿望',greeting:'新年祝福',review:'回望 2026'}
function countdown(){
 const hero=add(main,'article')
 add(hero,'small','NEW YORK　 /　 JAN 01 · 00:00')
 const title=add(hero,'h1','你好，2027')
 add(hero,'p',config.family+' · 距纽约时间 2027 年 1 月 1 日零点')
 const timer=add(hero,'div','',{className:'timer'})
 timer.setAttribute('role','timer')
 const digits=['天','时','分','秒'].map(unit=>{
 const cell=add(timer,'div'),value=add(cell,'strong')
 add(cell,'span',unit)
 return value
 })
 async function tick(){
 const r=await clock({current_time:new Date().toISOString()})
 if(r.fireworks_triggered){
 title.textContent=r.celebration_message
 hero.querySelector('p').textContent=config.family+' · 2027 年第 '+r.day_of_2027+' 天'
 timer.hidden=true
 hero.classList.add('celebrate')
 }else Object.values(r.remaining_time).forEach((v,i)=>digits[i].textContent=String(v).padStart(2,'0'))
 }
 tick();setInterval(tick,1000)
}
function journal(){
 const form=add(main,'form')
 add(form,'h2','写给新年的话')
 function select(label,items){
 const l=add(form,'label',label),box=add(l,'select')
 for(const [value,name] of Object.entries(items))add(box,'option',name,{value})
 return box
 }
 const people=Object.fromEntries(config.members.map(n=>[n,n]))
 const kind=select('记录类型',formats),who=select('我的名字',people),to=select('送给',people)
 const category=select('愿望分类',{family:'家庭',health:'健康',work:'工作',money:'财务',study:'学习',other:'其他'})
 const message=add(form,'textarea','',{required:true,maxLength:2000,rows:3})
 message.setAttribute('aria-label','内容')
 const submit=add(form,'button')
 const status=add(form,'p','仅保存在当前浏览器中。')
 status.setAttribute('role','status')
 kind.onchange=()=>{
 to.parentElement.hidden=kind.value!=='greeting'
 category.parentElement.hidden=kind.value!=='wish'
 message.placeholder={wish:'2027 年，我希望……',greeting:'愿新的一年……',review:'2026 年，最想记住的是……'}[kind.value]
 submit.textContent='保存'+formats[kind.value]
 }
 kind.onchange()
 const notice=()=>status.textContent='无法读写本地记录，请检查浏览器存储权限。'
 async function show(){
 const store=load()
 const {records:items}=await keep({action:'LIST_RECORDS'},store.filter(i=>i.kind!=='REVIEW'))
 const {review_entries}=await clock({current_time:new Date().toISOString(),review_entries:store.filter(i=>i.kind==='REVIEW')})
 records.replaceChildren()
 add(records,'h2','家庭纪念册')
 if(!store.length)add(records,'p','还没有记录。写下第一份愿望或祝福吧。')
 for(const item of [...items,...review_entries].reverse()){
 const row=add(records,'article')
 const wish=item.kind==='WISH'
 add(row,'small',wish?item.person_name+' · '+[...category.options].find(o=>o.value===item.category).textContent:item.kind==='GREETING'?item.sender_name+' → '+item.addressed_to:item.recorded_by+' · 2026')
 add(row,'p',item.wish_text??item.greeting_text??item.entry_text)
 if(wish&&item.state==='ACHIEVED')add(row,'strong','✓ 已实现')
 else if(wish)add(row,'button','标记已实现',{onclick:async()=>{
 try{const r=await keep({action:'MARK_WISH_ACHIEVED',wish_reference:item.record_reference},load())
 localStorage.setItem(key,JSON.stringify(r.store));await show()}catch{notice()}
 }})
 }
 }
 form.onsubmit=async e=>{
 e.preventDefault()
 const text=message.value.trim(),name=who.value
 if(!text){status.textContent='请先写下内容。';return}
 try{
 const store=load()
 const next=kind.value==='review'?[...store,{kind:'REVIEW',entry_text:text,recorded_by:name}]:(await keep(kind.value==='wish'?{action:'RECORD_WISH',wish:{person_name:name,wish_text:text,category:category.value}}:{action:'RECORD_GREETING',greeting:{sender_name:name,addressed_to:to.value,greeting_text:text}},store)).store
 localStorage.setItem(key,JSON.stringify(next))
 message.value='';status.textContent='已保存在当前浏览器中。';await show()
 }catch{notice()}
 }
 show().catch(notice)
 addEventListener('storage',()=>show().catch(notice))
}
const views={celebrate_new_year_countdown:countdown,keep_new_year_wishes_and_greetings:journal}
for(const operation of config.ops)views[operation]()
