// Visual adaptation of Tsiangana's Uiverse checkbox; the native input keeps semantics and focus.
export function enhanceCheckboxes(root){
 for(const input of root.querySelectorAll('input[type="checkbox"]:not(.vulkan-check-native)')){
  input.classList.add('vulkan-check-native');const face=document.createElement('span');face.className='vulkan-check-face';face.setAttribute('aria-hidden','true');
  const bg=document.createElement('span');bg.className='vulkan-check-bg';
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');
  const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d','M4 12L10 18L20 6');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','3');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.append(path);face.append(bg,svg);input.after(face);
  face.addEventListener('click',()=>{if(!face.closest('label')&&!input.disabled){input.click();input.focus();}});
 }
}
