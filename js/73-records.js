// Compare the displayed weights in integer grams, including equal weights.
export function recordComparison(species,leader) {
  const best=species?.[leader?.species_id];
  const grams=Math.round(Number(leader?.weight_kg)*1000);
  if(!best||!Number.isFinite(grams)||grams<=0)return '';
  const personal=Math.round(best.massKg*1000);
  const difference=grams-personal;
  const weight=(personal/1000).toLocaleString('ru-RU',{maximumFractionDigits:3})+' кг';
  const gap=Math.abs(difference).toLocaleString('ru-RU')+' г';
  return 'Личный рекорд за всё время · '+best.name+' · '+weight+' · '+
    (difference===0?'Вес как у лидера':difference>0?'До лидера '+gap:'Тяжелее лидера на '+gap);
}

export function recordNotes(specimen){
  const notes={};
  for(const field of ['method','tackle','bait']){
    const s=specimen.recordDetails?.[field];
    if(typeof s==='string'&&s.trim())notes[field]=s.trim().slice(0,80);
  }
  if(Number.isFinite(specimen.hookDepth)&&specimen.hookDepth>0)notes.depth=Math.round(specimen.hookDepth*10)/10;
  if(Number.isFinite(specimen.rigHeight)&&specimen.rigHeight>=0)notes.heightCm=Math.round(specimen.rigHeight*100);
  if(Number.isFinite(specimen.fightSeconds)&&specimen.fightSeconds>0)notes.seconds=Math.round(specimen.fightSeconds);
  return notes;
}

export function personalRecords(species,order){
  const rows=Object.values(species);
  return rows.sort((a,b)=>{
    if(order==='latest')return (b.at||0)-(a.at||0)||b.massKg-a.massKg;
    if(order==='count')return b.count-a.count||b.massKg-a.massKg;
    return b.massKg-a.massKg||a.name.localeCompare(b.name,'ru');
  });
}

export function recordLines(f){
  const date=new Date(f.at);
  const summary=[Number.isFinite(f.lengthCm)&&f.lengthCm>0?Math.round(f.lengthCm)+' см':'',
    'Поймано '+f.count, f.at&&Number.isFinite(date.getTime())?date.toLocaleDateString('ru-RU'):''];
  return [summary.filter(Boolean).join(' · '),rigDescription(f.notes)].filter(Boolean);
}

export function rigDescription(n={}){
  if(!n)return '';
  const gear=[n.method,n.tackle,n.bait].filter(s=>typeof s==='string'&&s.length<=80);
  if(Number.isFinite(n.depth)&&n.depth>0)gear.push('Глубина '+n.depth.toLocaleString('ru-RU')+' м');
  if(Number.isInteger(n.heightCm)&&n.heightCm>=0)gear.push(n.heightCm?'Настройка '+n.heightCm+' см над дном':'Настройка на дне');
  if(Number.isFinite(n.seconds)&&n.seconds>0)gear.push('Вываживание '+n.seconds+' с');
  return gear.join(' · ');
}
