'use strict';

const MyActions = (() => {
  const logic = typeof module !== 'undefined' && module.exports ? require('../v01/logic.js') : MyLogic;
  const scenes = typeof module !== 'undefined' && module.exports ? require('../v03/scenes.js') : MyScenes;
  const labels = {read:'阅读',collect:'拾取',talk:'交谈',sit:'坐下',rest:'休息',pet:'抚摸',enter:'进出建筑',observe:'查看'};
  const icons = {read:'book',collect:'sample',sit:'tool',rest:'tool',observe:'sample'};

  function targets(state) {
    const {world}=state;
    const explicit=world.actions??[];
    const definitions=scenes.candidatesFor(state);
    const portals=state.prepared.get(state.scene_id).transitions;
    const collectibleIds=new Set(explicit.filter(item=>item.type==='collect').map(item=>item.collectible_id));
    const namedRefs=new Set(explicit.flatMap(item=>[
      item.spot_id&&`memory/${item.spot_id}`, item.transition_id&&`transition/${item.transition_id}`,
      item.entity_id&&item.type==='talk'&&`entity/${item.entity_id}`
    ].filter(Boolean)));
    const authored=explicit.flatMap(item=>{
      const spot=world.interaction_points.find(entry=>entry.id===item.spot_id);
      const actor=state.actors.find(entry=>entry.id===item.entity_id);
      const portal=portals.find(entry=>entry.id===item.transition_id);
      const point=spot?.point??portal?.point??(actor?[actor.x,actor.y]:item.point);
      const radius=portal?.radius??item.radius??spot?.radius??46;
      if(!point || item.type==='collect'&&state.collected.includes(item.collectible_id)) return [];
      return [{...item,key:`authored/${item.id}`,point,radius,spot,actor,portal}];
    });
    const defaults=definitions.flatMap(({kind,item,point,radius})=>{
      const key=`${kind}/${item.id}`;
      if(namedRefs.has(key)) return [];
      const base={id:item.id,key,point,radius};
      if(kind==='memory') {
        const prop=world.props?.find(obj=>obj.spot_id===item.id);
        const title=prop?.name??world.landmarks.find(mark=>mark.id===item.landmark_id)?.name??'记忆';
        return [{...base,name:title,type:'read',spot:item,prop}];
      }
      if(kind==='entity') return [{...base,name:item.name,type:'talk',actor:item}];
      if(kind==='transition') return [{...base,name:item.name,type:'enter',portal:item}];
      return [{...base,name:item.name,type:'observe',text:item.description,prop:item}];
    });
    return [...authored,...defaults].map(item=>({...item,independent:collectibleIds.has(item.spot?.collectible_id)}));
  }

  function isReachable(state,item) {
    return item.type==='enter' ? scenes.reachableTransition(state,item.portal)
      : logic.nearby({...state.world,interaction_points:[item]},state);
  }

  function nearby(state) {
    return targets(state).filter(item=>isReachable(state,item))
      .sort((a,b)=>Math.hypot(a.point[0]-state.x,a.point[1]-state.y)-Math.hypot(b.point[0]-state.x,b.point[1]-state.y));
  }

  const result = {
    read(state,item) {
      const {spot}=item;
      if(!spot) return {kind:'panel',label:'阅读',text:item.text};
      const memoryId=spot.memory_id;
      if(memoryId&&!state.seen.includes(memoryId)) state.seen.push(memoryId);
      const collectibleId=spot.collectible_id;
      if(collectibleId&&!item.independent&&!state.collected.includes(collectibleId)) state.collected.push(collectibleId);
      return {kind:'memory',spot};
    },
    collect(state,item) {
      const reward=state.world.collectibles.find(entry=>entry.id===item.collectible_id);
      if(!reward||state.collected.includes(reward.id)) return null;
      state.collected.push(reward.id);
      return {kind:'collect',reward,text:item.text};
    },
    talk(state,item,phase) {return {kind:'panel',label:'交谈',text:scenes.dialogueFor(item.actor,phase)??item.text};},
    sit(state,item) {return {kind:'pose',pose:'sit',text:item.text??'坐一会儿。移动后起身。'};},
    rest(state,item) {return {kind:'pose',pose:'rest',text:item.text??'在这里歇一会儿。'};},
    pet(state,item) {return {kind:'panel',label:'抚摸宠物',text:item.text??'你伸手轻轻摸了摸它。'};},
    enter(state,item) {return {kind:'transition',portal:item.portal};},
    observe(state,item) {return {kind:'panel',label:'场景观察',text:item.text};}
  };

  function use(state,key,phase) {
    const item=targets(state).find(entry=>entry.key===key);
    if(!item || !isReachable(state,item)) return null;
    const effect=result[item.type]?.(state,item,phase);
    return effect?{...effect,item}:null;
  }

  return {nearby,targets,use,labels,icons};
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MyActions;
