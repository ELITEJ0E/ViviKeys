// Preserve native keyboard navigation in editors, Radix menus and sliders.
export function playbackShortcut(event){
 if(event.defaultPrevented||event.isComposing||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return null;
 const target=event.target;
 if(target?.isContentEditable||target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="combobox"],[role="slider"],[role="listbox"],[role="menu"],[role="menuitem"],[role="option"],[role="dialog"],[role="alertdialog"]'))return null;
 if(event.key==='ArrowLeft')return 'back';
 if(event.key==='ArrowRight')return 'forward';
 if(event.key===' '||event.code==='Space'){
  // Buttons and links keep their native activation (including Play/Pause).
  if(target?.closest?.('button,a[href],[role="button"],[role="switch"],summary'))return null;
  return event.repeat?'ignore':'toggle';
 }
 return null;
}
