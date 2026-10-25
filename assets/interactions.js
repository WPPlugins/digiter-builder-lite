(function(global){
 'use strict';

 function each(root,selector,ready,callback){
  root.querySelectorAll(selector).forEach(function(element){
   if(element.dataset[ready])return;
   element.dataset[ready]='1';
   callback(element);
  });
 }

 async function request(form,path,data){
 var endpoint=new URL(form.dataset.endpoint,location.href);
  if(endpoint.searchParams.has('rest_route'))endpoint.searchParams.set('rest_route',endpoint.searchParams.get('rest_route').replace(/\/$/,'')+path);
  else endpoint.pathname=endpoint.pathname.replace(/\/$/,'')+path;
  var headers={'Content-Type':'application/json'};
  if(form.dataset.nonce)headers['X-WP-Nonce']=form.dataset.nonce;
  var response=await fetch(endpoint.href,{
   method:'POST',
   credentials:'same-origin',
   headers:headers,
   body:JSON.stringify(Object.assign({post:Number(form.dataset.post),node:form.dataset.node,sourceChain:JSON.parse(form.dataset.sourceChain||'[]')},data||{}))
  });
  var json=await response.json().catch(function(){return {};});
  if(!response.ok){
   var error=Error(json.message||'The request could not be completed.');
   error.status=response.status;
   error.code=json.code||'';
   throw error;
  }
  return json;
 }

 function setStatus(form,message,error,moveFocus){
  var box=form.querySelector('[data-interaction-status]');
  if(!box)return;
  box.textContent=message||'';
  delete box.dataset.result;
  box.classList.toggle('dbs-interaction-error',!!error);
  if(message&&moveFocus!==false)box.focus();
 }

 function shuffleChildren(parent,selector){
  if(!parent)return [];
  var rows=Array.from(parent.children).filter(function(row){return row.matches(selector);});
  for(var i=rows.length-1;i>0;i--){
   var j=Math.floor(Math.random()*(i+1)),temporary=rows[i];
   rows[i]=rows[j];
   rows[j]=temporary;
  }
  rows.forEach(function(row){parent.appendChild(row);});
  return rows;
 }

 function session(form,type){return request(form,'/session',{type:type});}

 function quiz(form){
  var questions=form.querySelector('[data-quiz-questions]');
  var fields=Array.from(form.querySelectorAll('[data-quiz-question]'));
  var submit=form.querySelector('[data-quiz-submit]');
  var retry=form.querySelector('[data-quiz-retry]');
  var back=form.querySelector('[data-quiz-back]');
  var next=form.querySelector('[data-quiz-next]');
  var progress=form.querySelector('[data-quiz-progress]');
  var token='',tokenReadyAt=0,tokenExpiresAt=0,pending=null,step=0,busy=false,submitting=false;
  if(!submit||!retry||!back||!next||!fields.length)return;

  if(form.dataset.preview==='1'){
   submit.disabled=true;
   setStatus(form,'Quiz answers are scored on the published page.',false,false);
   return;
  }

  if(form.dataset.shuffle==='yes'){
   fields=shuffleChildren(questions,'fieldset[data-quiz-question]');
   fields.forEach(function(field,index){
    shuffleChildren(field.querySelector('.dbs-choice-list'),'label[data-quiz-option]');
    var visibleNumber=field.querySelector('legend > span');
    if(visibleNumber)visibleNumber.textContent=(index+1)+'.';
   });
  }

  function showStep(){
   var steps=form.dataset.layout==='steps';
   step=Math.max(0,Math.min(step,fields.length-1));
   fields.forEach(function(field,index){field.hidden=steps&&index!==step;});
   back.hidden=!steps||step===0;
   next.hidden=!steps||step>=fields.length-1;
   submit.hidden=steps&&step<fields.length-1;
   if(progress)progress.textContent=steps?'Question '+(step+1)+' of '+fields.length:fields.length+' questions';
  }

  function setBusy(value){
   busy=value;
   var locked=value||submitting;
   submit.disabled=locked;
   next.disabled=locked;
   back.disabled=locked;
   retry.disabled=locked;
  }

  function readAnswers(){
   var answers={},missing=null,valid=true;
   fields.forEach(function(field){
    var question=Number(field.dataset.quizQuestion),answer=field.querySelector('input:checked');
    if(!Number.isInteger(question)||!answer||!Number.isInteger(Number(answer.value))){valid=false;if(!missing)missing=field;return;}
    answers[question]=Number(answer.value);
   });
   return {answers:answers,missing:missing,valid:valid&&Object.keys(answers).length===fields.length};
  }

  function reportMissing(state){
   if(state.missing){step=Math.max(0,fields.indexOf(state.missing));showStep();}
   setStatus(form,'Answer every question before checking the result.',true,true);
   state.missing?.querySelector('input')?.focus();
  }

  async function renew(preserveStatus,focusError){
   if(pending)return pending;
   pending=(async function(){
    token='';tokenReadyAt=0;tokenExpiresAt=0;
    setBusy(true);
    if(!preserveStatus)setStatus(form,'Preparing the quiz…',false,false);
    try{
     var data=await session(form,'quiz'),now=Date.now();
     token=String(data.token||'');
     if(!token)throw Error('The quiz session could not be started.');
     tokenReadyAt=now+Math.max(0,Number(data.wait)||0)*1000+100;
     tokenExpiresAt=now+Math.max(1,Number(data.expires)||1)*1000;
     if(!preserveStatus)setStatus(form,'',false,false);
     return true;
    }catch(error){
     setStatus(form,error.message,true,focusError!==false);
     return false;
    }finally{
     setBusy(false);
    }
   })();
   try{return await pending;}finally{pending=null;}
  }

  async function prepareToken(){
   if(!token||Date.now()>=tokenExpiresAt-2000){if(!(await renew(false,true)))return false;}
   var remaining=tokenReadyAt-Date.now();
   if(remaining>0)await new Promise(function(resolve){setTimeout(resolve,remaining);});
   return !!token;
  }

  next.addEventListener('click',function(){
   if(busy)return;
   var input=fields[step].querySelector('input:checked');
   if(!input){
    setStatus(form,'Choose an answer before continuing.',true,true);
    fields[step].querySelector('input')?.focus();
    return;
   }
   setStatus(form,'',false,false);
   step++;
   showStep();
   fields[step].querySelector('input')?.focus();
  });

  back.addEventListener('click',function(){
   if(busy||step===0)return;
   step--;
   showStep();
   (fields[step].querySelector('input:checked')||fields[step].querySelector('input'))?.focus();
  });

  form.addEventListener('change',function(){
   var box=form.querySelector('[data-interaction-status]');
   if(box&&box.classList.contains('dbs-interaction-error'))setStatus(form,'',false,false);
  });

  form.addEventListener('submit',async function(event){
   event.preventDefault();
   if(busy||submitting)return;
   var state=readAnswers();
   if(!state.valid){reportMissing(state);return;}
   submitting=true;
   setBusy(false);
   if(!(await prepareToken())){submitting=false;setBusy(false);return;}

   // The visitor may change a radio choice while a lazy session or proof wait
   // completes. Read the live form again immediately before locking and sending.
   state=readAnswers();
   if(!state.valid){submitting=false;setBusy(false);reportMissing(state);return;}
   var answers=state.answers;
   fields.forEach(function(field){field.disabled=true;});

   setBusy(true);
   setStatus(form,'Checking answers…',false,false);
   try{
    var result=await request(form,'/quiz/submit',{token:token,answers:answers});
    token='';
    form.classList.remove('dbs-quiz-passed','dbs-quiz-failed');
    form.classList.add(result.passed?'dbs-quiz-passed':'dbs-quiz-failed');
    fields.forEach(function(field){field.disabled=true;field.hidden=false;});
    back.hidden=true;
    next.hidden=true;
    submit.hidden=true;
    retry.hidden=false;
    submitting=false;
    setBusy(false);

    var box=form.querySelector('[data-interaction-status]');
    if(!box)return;
    box.replaceChildren();
    box.dataset.result=result.passed?'pass':'fail';
    box.classList.remove('dbs-interaction-error');
    var strong=document.createElement('strong');
    strong.textContent=result.message||'';
    var score=document.createElement('p');
    score.textContent='Score: '+result.score+' / '+result.maximum+' ('+result.percentage+'%)';
    box.append(strong,score);
    var review=form.querySelector('[data-quiz-review]');
    var list=review?.querySelector('[data-quiz-review-list]');
    if(list)list.replaceChildren();
    if(review)review.hidden=true;
    if(list&&Array.isArray(result.answers)&&result.answers.length){
     result.answers.forEach(function(row){
      var item=document.createElement('li');
      item.className=row.isCorrect?'is-correct':'is-incorrect';
      var label=document.createElement('strong');
      var field=fields.find(function(candidate){return Number(candidate.dataset.quizQuestion)===Number(row.index);});
      item.dataset.quizReviewIndex=field?.dataset.quizSource||String(row.index);
      var legend=field?.querySelector('legend');
      var question=legend?.textContent.trim()||('Question '+(Number(row.index)+1));
      label.textContent=question+' — '+(row.isCorrect?'Correct':'Incorrect');
      item.append(label);
      if(Object.prototype.hasOwnProperty.call(row,'correctAnswer')){
       var answer=document.createElement('span');
       answer.textContent=' Correct answer: '+row.correctAnswer;
       item.append(answer);
      }
      if(row.explanation){
       var explanation=document.createElement('p');
       explanation.textContent=row.explanation;
       item.append(explanation);
      }
      list.append(item);
     });
     review.hidden=false;
    }
    box.focus();
   }catch(error){
    token='';
    fields.forEach(function(field){field.disabled=false;});
    submitting=false;
    setBusy(false);
    setStatus(form,error.message,true,true);
    await renew(true,false);
   }
  });

  retry.addEventListener('click',async function(){
   if(busy)return;
   form.classList.remove('dbs-quiz-passed','dbs-quiz-failed');
   form.reset();
   fields.forEach(function(field){field.disabled=false;});
   var review=form.querySelector('[data-quiz-review]');
   if(review){review.hidden=true;review.querySelector('[data-quiz-review-list]')?.replaceChildren();}
   retry.hidden=true;
   submit.hidden=false;
   step=0;
   showStep();
   if(await renew(false,true))fields[0].querySelector('input')?.focus();
  });

  showStep();
  var warm=function(){if(!token&&!pending)renew(true,false);};
  form.addEventListener('focusin',warm,{once:true});
  form.addEventListener('change',warm,{once:true});
 }

 function renderPoll(form,results){
  if(!results||!Array.isArray(results.items))return;
  results.items.forEach(function(item){
   var input=form.querySelector('input[name="choice"][value="'+Number(item.index)+'"]');
   var row=input?.closest('[data-poll-option]');
   if(!row)return;
   var label=row.querySelector('[data-poll-result]'),bar=row.querySelector('.dbs-poll-bar i');
   if(label)label.textContent=item.percentage+'% · '+item.votes+' vote'+(item.votes===1?'':'s');
   if(bar)bar.style.width=Math.max(0,Math.min(100,Number(item.percentage)||0))+'%';
  });
  form.classList.add('dbs-poll-results');
  var total=form.querySelector('[data-poll-total]');
  if(total)total.textContent=results.total+' votes';
 }

 function poll(form){
  var submit=form.querySelector('[data-poll-submit]');
  var fieldset=form.querySelector('fieldset');
  var token='',tokenReadyAt=0,tokenExpiresAt=0,pending=null,sessionBusy=false,sending=false;
  var closed=fieldset?fieldset.disabled:false,voted=false;
  if(!submit||!fieldset)return;
  if(form.dataset.preview==='1'){
   submit.disabled=true;
   setStatus(form,'Voting and live results are available on the published page.',false,false);
   return;
  }

  function updateControls(){
   fieldset.disabled=sending||closed||voted;
   submit.disabled=sessionBusy||sending||closed||voted;
  }

  function applyState(data,preserveStatus,focusMessage){
   closed=!!data.closed;
   voted=!!data.voted;
   if(data.results)renderPoll(form,data.results);
   if(closed)setStatus(form,data.closedMessage||'This poll is closed.',false,!!focusMessage);
   else if(voted)setStatus(form,'A vote from this visitor has already been recorded.',false,!!focusMessage);
   else if(!preserveStatus)setStatus(form,'',false,false);
   if(closed)form.querySelector('[data-interaction-status]').dataset.result='closed';
   updateControls();
  }

  async function renew(preserveStatus,focusError){
   if(pending)return pending;
   pending=(async function(){
    token='';tokenReadyAt=0;tokenExpiresAt=0;
    sessionBusy=true;
    updateControls();
    if(!preserveStatus)setStatus(form,'Preparing the poll…',false,false);
    try{
     var data=await session(form,'poll'),now=Date.now();
     token=String(data.token||'');
     if(!token)throw Error('The poll session could not be started.');
     tokenReadyAt=now+Math.max(0,Number(data.wait)||0)*1000+100;
     tokenExpiresAt=now+Math.max(1,Number(data.expires)||1)*1000;
     applyState(data,preserveStatus,focusError);
     return true;
    }catch(error){
     token='';
     setStatus(form,error.message,true,focusError!==false);
     return false;
    }finally{
     sessionBusy=false;
     updateControls();
    }
   })();
   try{return await pending;}finally{pending=null;}
  }

  async function prepareToken(){
   if(pending&&!(await pending))return false;
   if(!token||Date.now()>=tokenExpiresAt-2000){if(!(await renew(false,true)))return false;}
   var remaining=tokenReadyAt-Date.now();
   if(remaining>0)await new Promise(function(resolve){setTimeout(resolve,remaining);});
   return !!token;
  }

  async function loadVisibleResults(){
   if(!['always','after-vote'].includes(form.dataset.results))return;
   try{
    var data=await request(form,'/poll/results',{});
    applyState(data,true,false);
   }catch(error){
    if(form.dataset.results==='always')setStatus(form,error.message,true,false);
   }
  }

  form.addEventListener('submit',async function(event){
   event.preventDefault();
   if(sending||closed||voted)return;
   var choice=form.querySelector('input[name="choice"]:checked');
   if(!choice){
    setStatus(form,'Choose an answer before voting.',true,true);
    form.querySelector('input[name="choice"]:not(:disabled)')?.focus();
    return;
   }
   sending=true;
   updateControls();
   setStatus(form,'Preparing the poll…',false,false);
   try{
    if(!(await prepareToken()))return;
    if(closed||voted)return;
    // Re-read after all asynchronous preparation. The fieldset is locked while
    // preparing, so the visible selection and submitted selection stay equal.
    choice=form.querySelector('input[name="choice"]:checked');
    if(!choice){setStatus(form,'Choose an answer before voting.',true,true);return;}
    setStatus(form,'Saving vote…',false,false);
    var result=await request(form,'/poll/vote',{token:token,answer:Number(choice.value)});
    token='';
    voted=true;
    if(result.results)renderPoll(form,result.results);
    setStatus(form,result.message||'Thank you for voting.',false,true);
   }catch(error){
    token='';
    setStatus(form,error.message,true,true);
    await renew(true,false);
   }finally{
    sending=false;
    updateControls();
   }
  });

  var warm=function(){if(!token&&!pending)renew(true,false);};
  form.addEventListener('focusin',warm,{once:true});
  form.addEventListener('change',warm,{once:true});
  loadVisibleResults();
 }

 function init(root){
  root=root||document;
  each(root,'[data-dbs-quiz]','quizReady',quiz);
  each(root,'[data-dbs-poll]','pollReady',poll);
 }

 global.DIGIBLInteractions={init:init};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){init(document);});
 else init(document);
})(typeof window!=='undefined'?window:globalThis);
