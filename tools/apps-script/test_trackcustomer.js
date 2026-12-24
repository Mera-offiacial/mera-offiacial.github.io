const fs=require('fs'),vm=require('vm');let p=0,f=0;const t=(n,ok,i)=>{ok?p++:(f++,console.log('FAIL',n,JSON.stringify(i)))};
const H=['Tracking','Carrier','Orders','Brands','Registered At','Status','Sub Status','Last Event','Last Event At','Events JSON','Updated At','Note'];
const row=(n,o,s,ev)=>[n,'Flash',o,'B',new Date(1e12),s,'','x','2026-12-24T09:15:00+07:00',JSON.stringify(ev||[]),new Date(),''];
function world(resp,{props={},rows=[H,row("TH1",'MO-1, MO-2','Delivered',[{t:'ส่งแล้ว',l:'กทม',at:'2026-12-24T09:15:00+07:00'}]),row('TH2','MO-1','InTransit'),row('TH3','MO-9','Exception'),row('TH4','MO-1','DeliveryFailure')],noTab}={}){
 const log=[],c={console:{log:x=>log.push(x),warn:x=>log.push(x)},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 webSS_:()=>({getSheetByName:()=>noTab?null:{getLastRow:()=>rows.length,getLastColumn:()=>rows[0].length,getRange:(r,k,a=1,b=1)=>({getValue:()=>rows[r-1][k-1],getValues:()=>rows.slice(r-1,r-1+a).map(x=>x.slice(k-1,k-1+b))})}})};
 vm.createContext(c);vm.runInContext('function webRoute_(b){return RESP(b)}',Object.assign(c,{RESP:()=>JSON.parse(JSON.stringify(resp))}));vm.runInContext(fs.readFileSync(require('path').join(__dirname,'Web_TrackCustomer.gs'),'utf8'),c);return{c,log}}
const O={id:'MO-1',shipments:[{brand:'A',tracking:'th1'},{brand:'B',tracking:'TH2'},{brand:'C',tracking:'TH3'},{brand:'D',tracking:'TH1, TH4'}]};
let w=world({ok:true,order:O}),r=w.c.webRoute_({action:'order'}).order.shipments;
t('match',r[0].track.status==='Delivered'&&r[0].track.events[0].at===Date.parse('2026-12-24T09:15:00+07:00'),r[0]);t('transit',r[1].track.status==='InTransit');t('other order not leaked',!r[2].track,r[2]);t('worst wins',r[3].track.status==='DeliveryFailure');
t('list',world({ok:true,orders:[O]}).c.webRoute_({action:'myOrders'}).orders[0].shipments[0].track);
t('confirm',world({ok:true,order:O}).c.webRoute_({action:'confirmReceived'}).order.shipments[1].track);
t('other action untouched',!world({ok:true,order:O}).c.webRoute_({action:'brandOrders'}).order.shipments[0].track);
t('off',!world({ok:true,order:O},{props:{TRC_OFF:'1'}}).c.webRoute_({action:'order'}).order.shipments[0].track);
t('no tab',world({ok:true,order:O},{noTab:1}).c.webRoute_({action:'order'}).ok);
w=world({ok:true,order:O},{rows:[['x'],['y']]});t('broken tab safe',w.c.webRoute_({action:'order'}).ok&&w.log.length===1,w.log);
t('auth error passes',world({ok:false,error:'AUTH'}).c.webRoute_({action:'order'}).error==='AUTH');
t('single',world({ok:true,order:{id:'MO-2',tracking:'TH1'}}).c.webRoute_({action:'order'}).order.track.status==='Delivered');
t('received skipped',!world({ok:true,order:{...O,received:true}}).c.webRoute_({action:'order'}).order.shipments[0].track);
w=world({});w.c.trcTest();t('trcTest',/พร้อมใช้/.test(w.log[0]),w.log);
console.log(p,'pass',f,'fail');
