// Source percentages [first clear floor, bottom, left, right] measured on the uncropped art.
// Keep the back edge above the tips of the first hexes (102 - 43*cos(45°) = 71.6).
window.paintHexGround = (() => {
  const bounds = {
    'training-1':[46], 'training-2':[46], 'training-3':[49], 'training-4':[47],
    'moon-1':[67,100,6,94], 'moon-2':[60,96,5,95], 'moon-3':[64], 'moon-4':[62],
    'desert-1':[56], 'desert-2':[48], 'desert-3':[61], 'desert-4':[49],
    'dragon-1':[72,98,6,94], 'dragon-2':[59], 'dragon-3':[65], 'dragon-4':[52],
    'immortal-1':[52], 'immortal-2':[57,100,4,90], 'immortal-3':[66], 'immortal-4':[56],
    'heaven-1':[68], 'heaven-2':[61], 'heaven-3':[55], 'heaven-4':[65],
    'darkforest-1':[55], 'darkforest-2':[51], 'darkforest-3':[55], 'darkforest-4':[54],
    'castle-basement':[54], 'castle-prison':[65], 'castle-music':[55], 'castle-dining':[53],
    'castle-lounge':[47], 'castle-armory':[45], 'castle-laboratory':[52], 'castle-ritual':[49],
    'castle-library':[56], 'castle-banquet':[49], 'castle-treasury':[46], 'castle-throne':[75],
    'colosseum-1':[64], 'colosseum-2':[54], 'colosseum-3':[47], 'colosseum-4':[49],
    'dungeon-1':[57,100,5,95], 'dungeon-2':[56], 'dungeon-3':[67], 'dungeon-4':[55],
    'dungeon-5':[54,100,10,96], 'dungeon-6':[55,100,5,95], 'dungeon-7':[45],
    'tower-lower':[52], 'tower-upper':[46], 'pvp-arena':[49],
    'war-capital':[54], 'war-village':[55], 'raid-camp':[50],
    // Country and island encounters can send their own background after setup.
    'arena-v2':[66], 'boss-v2':[65], 'desert-v2':[56,93,22,78],
    'forest-v2':[58,85,12,88], 'fortress-v2':[63], 'mist-v2':[61,93,14,86],
    'ruins-v2':[59,94,9,91], 'throne-v2':[57,89], 'training-v2':[48,89,34,97],
    'volcano-v2':[53,82,16,84], 'world-v2':[57,93],
    'battle-coast-v1':[47,91,8,92], 'battle-forest-v1':[45,77,16,84],
    'battle-mountain-v1':[46,79,12,88], 'battle-snow-v1':[45,88,12,88],
    'battle-volcano-v1':[46,82,13,87]
  };
  const file = src => src.split(/[?#]/)[0].split('/').pop().replace(/\.webp$/i,'');
  const names = new Map(Object.entries(labScenes).map(([id,src]) => [file(src),id]));
  let active, observer;
  function layout() {
    const board = document.getElementById('board');
    const {width:w,height:h} = board.getBoundingClientRect();
    if (!w || !h) return;
    // Match the board's xMidYMax meet transform, including spare space on tall or wide screens.
    const {width,height} = board.viewBox.baseVal;
    const scale = Math.min(w/width,h/height);
    const span = Math.ceil(w/scale), left = (width-span)/2;
    const [top,bottom=100,x=0,right=100] = active;
    const edge = 62, topSpace = edge + Math.ceil(h/scale-height);
    const skyHeight = Math.max(topSpace+1, Math.round(span*2/3*top/(right-x)));
    function place(id,y,depth,from,to) {
      const pane = document.getElementById(id);
      pane.setAttribute('x',left);
      pane.setAttribute('width',span);
      pane.setAttribute('y',y);
      pane.setAttribute('height',depth);
      pane.setAttribute('viewBox',[x,from,right-x,to-from].join(' '));
    }
    // Keep the architecture upright. Only the ground fills the play area.
    place('hexHorizon',edge-skyHeight,skyHeight+1,0,top+top/skyHeight);
    place('hexFloor',edge,height-edge+1,top,bottom);
  }
  return (scene,override) => {
    const src = override || labScenes[scene] || labScenes['training-1'];
    const key = file(src);
    const name = names.get(key) || (Object.hasOwn(bounds,key) ? key : scene);
    active = bounds[name] || [65];
    document.getElementById('labScenery').setAttribute('href',src);
    if (!observer && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(layout);
      observer.observe(document.getElementById('board'));
    }
    layout();
  };
})();
