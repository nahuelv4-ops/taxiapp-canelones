// Liquidación privada del conductor, independiente del importe de reserva.
export const methods=['Efectivo','Débito (POS / Tap to Phone)','Transferencia','Fiado / Convenio','Mercado Pago'];
export const extraKeys=['espera','peaje','valijas','convenio'];
export function suggestedFare(km,date=new Date(),nightOverride){
 const night=nightOverride??(date.getHours()>=22||date.getHours()<6||date.getDay()===0);
 return Number.isFinite(km)&&km>=0?Math.round((8111+1167*Math.ceil(Math.max(0,km*1000-700)/140))*(night?1.2:1)):null;
}
// Perfil experimental del reloj indicado por el conductor. Solo comparación privada.
export function meterNight(date=new Date()){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Montevideo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date);
 const minutes=Number(parts.find(p=>p.type==='hour').value)*60+Number(parts.find(p=>p.type==='minute').value);
 return minutes>=1170||minutes<390;
}
export function calcularTarifaCanelones(distanciaKm,esNocturno=meterNight()){
 if(!Number.isFinite(distanciaKm)||distanciaKm<0)return null;
 // Redondear ruido binario, no la distancia física; 785 m debe ser exactamente una ficha.
 const metros=Number((distanciaKm*1000).toFixed(6));
 const fichas=Math.ceil(Math.max(0,metros-700)/85);
 // Diurno: importes internos en centésimos, redondeados al peso que muestra el reloj.
 // Nocturno: conservar hipótesis previa hasta disponer de tickets nocturnos.
 return esNocturno?97+fichas*15:Math.round((8111+fichas*1167)/100);
}
export const cents=n=>Number.isFinite(n)&&n>=0&&n<=1000000?Math.round(n*100):null;
export function shiftSummary(rows){
 const result={trips:rows.length,meters:0,total:0,collected:0,credit:0,byMethod:{}};
 for(const row of rows){
  result.meters+=Number.isFinite(row.meters)?row.meters:0;result.total+=row.total||0;result.collected+=row.collected||0;
  const credit=row.method==='Fiado / Convenio'?Math.max(0,(row.total||0)-(row.collected||0)):0;result.credit+=credit;
  result.byMethod[row.method]=(result.byMethod[row.method]||0)+(row.collected||0);
 }
 return result;
}
export function csv(rows,expenses){
 const quote=v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s)||/^[\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const dec=n=>Number.isFinite(n)?(n/100).toFixed(2).replace('.',','):'';
 const cols=['Fecha','Hora','Origen','Destino','Km','Importe base ($U)','Espera ($U)','Peaje ($U)','Valijas ($U)','Convenio ($U)','Extras ($U)','Importe total ($U)','Cobrado ($U)','Fiado a descontar solo de entrega ($U)','Medio de pago','Convenio','ID viaje'];
 const lines=rows.map(r=>{const d=new Date(r.closedAt?.toMillis?.()??r.closedAt),credit=r.method==='Fiado / Convenio'?Math.max(0,r.total-r.collected):0;return [d.toLocaleDateString('es-UY',{timeZone:'America/Montevideo'}),d.toLocaleTimeString('es-UY',{timeZone:'America/Montevideo'}),r.origin,r.destination,(r.meters/1000).toFixed(3).replace('.',','),dec(r.base),...extraKeys.map(k=>dec(r.extras[k])),dec(extraKeys.reduce((s,k)=>s+r.extras[k],0)),dec(r.total),dec(r.collected),dec(credit),r.method,r.convention,r.id];});
 return '\uFEFF'+(expenses===undefined?[cols,...lines]:[[...cols,'Gastos del turno solo entrega ($U)'],...lines.map(r=>[...r,'']),[...Array(cols.length).fill(''),dec(expenses)]]).map(row=>row.map(quote).join(';')).join('\r\n');
}
export function whatsappLink(phone,message){const n=String(phone||'').replace(/^\+/,'');return /^[1-9][0-9]{7,14}$/.test(n)?'https://wa.me/'+n+'?text='+encodeURIComponent(message):null;}
export function locationMessage(fix,now=Date.now()){
 if(!fix||!Array.isArray(fix.point)||fix.point.length!==2||!fix.point.every(Number.isFinite)||now-fix.at>60000||fix.accuracy>50)return null;
 return 'Alerta de TaxiApp. Necesito asistencia. Mi ubicación al '+new Date(fix.at).toLocaleString('es-UY',{timeZone:'America/Montevideo'})+': https://www.google.com/maps/search/?api=1&query='+fix.point.join(',')+' (ubicación puntual, no seguimiento en vivo).';
}
export function closeForm(ride,commit){
 const dialog=document.createElement('dialog');dialog.className='settle-form';
 dialog.innerHTML='<form><h2>Cerrar viaje</h2><p>Registrá el taxímetro real. El cálculo es orientativo y no genera un cobro electrónico.</p><label>Km del viaje (sin recogida)<input name="km" type="number" min="0" max="2000" step="0.001" required></label><label><input name="night" type="checkbox"> Nocturno, domingo o feriado (según corresponda)</label><button type="button" data-estimate>Recalcular sugerencia por fichas</button><details data-calibration><summary>Comparar con mi reloj (prueba privada)</summary><p>Perfil diurno ajustado a dos observaciones del reloj: 800 m = $104 y 900 m = $116. Bandera $81,11 y ficha $11,67, con redondeo al peso. Los 85 m por ficha y la franja nocturna siguen pendientes de calibración. No se usa para cotizar, cobrar ni rellenar el importe final.</p><label>Franja del reloj<select name="meterMode"><option value="auto">Automática (19:30–06:30)</option><option value="day">Día</option><option value="night">Noche</option></select></label><p data-meter></p><p>Compará con el ticket del taxímetro y registrá únicamente el importe real autorizado.</p></details><label>Importe base ($U)<input name="base" type="number" min="0" max="1000000" step="0.01" required></label><div data-extras></div><label>Convenio<select name="convention"><option value="">Ninguno</option><option>COMECA</option><option>SEMIC</option><option>Otro</option></select></label><fieldset><legend>Medio de pago real</legend><div data-methods></div></fieldset><p data-total></p><label>Importe efectivamente recibido ($U)<input name="collected" type="number" min="0" max="1000000" step="0.01" required></label><p data-error role="alert"></p><button type="submit">Confirmar cierre</button><button type="button" data-cancel>Volver sin cerrar</button></form>';
 document.body.append(dialog);const form=dialog.querySelector('form'),e=form.elements;
 for(const k of extraKeys){const l=document.createElement('label');l.textContent=k==='convenio'?'Otro adicional autorizado / convenio ($U)':k+' ($U)';const input=document.createElement('input');input.name=k;input.type='number';input.min='0';input.max='1000000';input.step='0.01';input.value='0';l.append(input);dialog.querySelector('[data-extras]').append(l);}
 for(const method of methods){const l=document.createElement('label'),r=document.createElement('input');r.type='radio';r.name='method';r.value=method;r.required=true;l.append(r,document.createTextNode(method));dialog.querySelector('[data-methods]').append(l);}
 const km=ride.trip?.meters/1000;e.km.value=Number.isFinite(km)?km.toFixed(3):'';const now=new Date();e.night.checked=now.getHours()>=22||now.getHours()<6||now.getDay()===0;
 const estimate=()=>{if(e.km.value!=='')e.base.value=(suggestedFare(Number(e.km.value),now,e.night.checked)/100).toFixed(2);};
 const read=()=>{const base=cents(Number(e.base.value)),extras=Object.fromEntries(extraKeys.map(k=>[k,cents(Number(e[k].value))]));return {base,extras,total:base+Object.values(extras).reduce((a,b)=>a+b,0)};};
 let editedCollected=false;
 function update(){const {total}=read();const mode=e.meterMode.value,isNight=mode==='auto'?meterNight():mode==='night',estimate=e.km.value===''?null:calcularTarifaCanelones(Number(e.km.value),isNight);dialog.querySelector('[data-meter]').textContent=estimate===null?'Ingresá los km.':'Reloj simulado '+(isNight?'nocturno':'diurno')+': $U '+estimate.toFixed(2)+' · solo referencia privada.';dialog.querySelector('[data-total]').textContent='Total registrado: $U '+(total/100).toFixed(2);if(!editedCollected)e.collected.value=e.method.value==='Fiado / Convenio'?'0':e.method.value==='Mercado Pago'?(ride.paymentResult?.status==='approved'?(ride.paymentResult.cents/100).toFixed(2):'0'):(total/100).toFixed(2);}
 e.collected.oninput=()=>editedCollected=true;form.addEventListener('input',update);
 dialog.querySelector('[data-estimate]').onclick=()=>{estimate();update();};estimate();update();
 if(ride.paymentResult?.status==='approved'){e.method.value='Mercado Pago';update();}
 dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();
 form.onsubmit=async ev=>{ev.preventDefault();const data=read(),collected=cents(Number(e.collected.value)),method=e.method.value;
 const error=dialog.querySelector('[data-error]');
 if(data.base===null||Object.values(data.extras).some(v=>v===null)||data.total>100000000||collected===null||collected>data.total||!methods.includes(method)||(method==='Mercado Pago'&&collected>(ride.paymentResult?.status==='approved'?ride.paymentResult.cents:0))){error.textContent='Revisá importe, adicionales y acreditación. No registres dinero que no recibiste.';return;}
 if(ride.paymentResult?.status==='approved'&&method!=='Mercado Pago'){error.textContent='Ya hay un pago acreditado en Mercado Pago. Registralo sin duplicar el cobro.';return;}
 const submit=form.querySelector('[type=submit]');submit.disabled=true;
 try{await commit({...data,collected,method,convention:e.convention.value,meters:Math.round(Number(e.km.value)*1000)});dialog.close();}catch{error.textContent='No se pudo guardar el cierre. Verificá la conexión y no cobres nuevamente.';submit.disabled=false;}
 };
 dialog.showModal();
}
