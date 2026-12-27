import {PointLight, SpotLight} from 'three';

// Three.js specializes shaders by light and shadow counts. Keep the same
// three slots even when a player rents, leaves, brakes or switches lights.
export function createVehicleLights(scene){
  const main=new SpotLight(0xffedce,0,95,.24,.74,2);
  const fill=new SpotLight(0xffedce,0,30,.59,.74,2);
  const rear=new PointLight(0xff2108,0,2.7,2);
  main.castShadow=true;
  main.shadow.mapSize.set(1024,1024);
  main.shadow.camera.near=.15;
  main.shadow.camera.far=95;
  main.shadow.bias=-.00015;
  main.shadow.normalBias=.025;
  main.shadow.autoUpdate=false;
  main.shadow.needsUpdate=true;
  scene.add(main,main.target,fill,fill.target,rear);

  function beam(light,source,power,distance,angle,reach,height){
    light.intensity=source?power:0;
    if(!source)return;
    light.distance=distance;
    light.angle=angle;
    const {chassis,yl,zl}=source;
    chassis.localToWorld(light.position.set(0,yl+.035,zl+.10));
    chassis.localToWorld(light.target.position.set(0,height,zl+reach));
  }
  return function update(view,local,others){
    const p=view.position;
    const own=local?.root.visible&&local.root.position.distanceToSquared(p)<125**2?local:null;
    let closest=null,second=null,near=85**2,next=85**2;
    for(const {vehicle} of others.values()){
      const source=vehicle?.lights;
      if(!source?.on||!source.root.visible)continue;
      const d=source.root.position.distanceToSquared(p);
      if(d<near){
        second=closest;next=near;closest=source;near=d;
      }else if(d<next){second=source;next=d;}
    }
    const driver=own?.on?own:null;
    const primary=driver||closest;
    const other=driver?closest:second;
    main.shadow.autoUpdate=Boolean(primary);
    if(driver)beam(main,driver,880,95,.24,39,.12);
    else beam(main,primary,660,66,.31,28,.12);
    if(other)beam(fill,other,660,66,.31,28,.12);
    else beam(fill,driver,115,30,.59,9,.03);
    const tail=own?.brake||own?.on?own:closest;
    rear.intensity=tail?(tail.brake?5.4:.24):0;
    if(tail)tail.chassis.localToWorld(rear.position.set(0,.70,-1.58));
  };
}
