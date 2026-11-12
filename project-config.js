(() => {
  const flux = document.body.dataset.mod === 'flux';
  window.DFM_PROJECT_CONFIG = flux ? {
    id: 'flux', namespace: 'dimensionalflux',
    curseforgeProjectId: 1785520, modrinthProjectId: 'ufMZiRnE',
    home: 'dimensional-flux.html', guide: 'dimensional-flux-guia.html',
    heroAsset: 'dimensional_controller', imageDirectory: 'images/dimensional-flux/'
  } : {
    id: 'miner', namespace: 'dimensionalfluxminer',
    curseforgeProjectId: 1733017, modrinthProjectId: 'vTLvFHBt',
    home: 'index.html', guide: 'guia.html',
    heroAsset: 'dimensional_flux_miner', imageDirectory: 'images/'
  };
})();
