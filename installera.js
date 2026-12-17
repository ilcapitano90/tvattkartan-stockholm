
if('serviceWorker' in navigator && window.isSecureContext && location.protocol!=='file:'){
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register('./sw.js').catch(error=>console.warn('Webbappens offlinefunktion kunde inte registreras.',error));
  });
}