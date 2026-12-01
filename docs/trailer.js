(function(){
 'use strict';
 var match=/^#([A-Za-z0-9_-]{11})$/.exec(location.hash),player=null;
 if(!match)return;
 var id=match[1];
 function post(state){
  if(window.parent!==window)window.parent.postMessage({zelvoTrailer:state,video:id},'*');
 }
 window.onYouTubeIframeAPIReady=function(){
  player=new window.YT.Player('player',{
   width:'100%',height:'100%',videoId:id,
   playerVars:{origin:location.origin,autoplay:1,playsinline:1,controls:1,rel:0},
   events:{
    onReady:function(e){post('ready');var frame=e.target.getIframe();if(frame)frame.title='YouTube trailer player';},
    onStateChange:function(e){if(e.data===1)post('playing');else if(e.data===2||e.data===0)post('paused');},
    onAutoplayBlocked:function(){post('autoplay-blocked');},
    onError:function(e){post('error-'+e.data);}
   }
  });
 };
 window.addEventListener('message',function(e){
  // Only this iframe's direct parent can control its own trailer.
  var d=e.data;
  if(e.source!==window.parent||!player||!d||d.video!==id)return;
  if(d.zelvoTrailerCommand==='play')player.playVideo();
  else if(d.zelvoTrailerCommand==='pause')player.pauseVideo();
 });
 var script=document.createElement('script');
 script.src='https://www.youtube.com/iframe_api';
 script.onerror=function(){post('error-load');};
 document.head.appendChild(script);
}());
