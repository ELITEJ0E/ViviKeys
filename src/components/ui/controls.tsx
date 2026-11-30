import * as React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import * as Slider from '@radix-ui/react-slider';
import * as Switch from '@radix-ui/react-switch';
import * as Dropdown from '@radix-ui/react-dropdown-menu';
import * as Progress from '@radix-ui/react-progress';
import {Check,ChevronDown,Download,X} from 'lucide-react';
import {clsx} from 'clsx';

// Adapted from JOE-Music's Radix Select primitives; styled for ViviKeys.
export const Button=React.forwardRef<HTMLButtonElement,React.ButtonHTMLAttributes<HTMLButtonElement>>(
  ({className,type='button',...props},ref)=><button ref={ref} type={type} className={clsx('vk-button',className)} {...props}/>);
Button.displayName='Button';
export const Input=React.forwardRef<HTMLInputElement,React.InputHTMLAttributes<HTMLInputElement>>(
  ({className,...props},ref)=><input ref={ref} className={clsx('vk-input',className)} {...props}/>);
Input.displayName='Input';
type Option=React.ReactElement<{value:string|number;children:React.ReactNode;disabled?:boolean}>;
type SelectProps={value:string|number;onChange:(event:{target:{value:string}})=>void|Promise<void>;children:React.ReactNode;disabled?:boolean;'aria-label':string;className?:string};
function portalContainer(){return typeof document==='undefined'?undefined:document.fullscreenElement as HTMLElement|null||undefined;}
// Non-modal Radix menu: unlike modal Select, the trigger stays interactive
// while the menu is open, so a second touch/mouse press reliably toggles it.
export function SelectField({value,onChange,children,disabled,'aria-label':label,className}:SelectProps){
 const options=React.Children.toArray(children).filter(React.isValidElement) as Option[];
 const [open,setOpen]=React.useState(false),selected=options.find(o=>String(o.props.value)===String(value));
 return <Dropdown.Root modal={false} open={open} onOpenChange={setOpen}>
  <Dropdown.Trigger asChild><Button role="combobox" aria-label={label} aria-haspopup="listbox" aria-expanded={open} disabled={disabled} className={clsx('vk-button vk-select',className)}><span>{selected?.props.children??String(value)}</span><ChevronDown size={14}/></Button></Dropdown.Trigger>
  <Dropdown.Portal container={portalContainer()}><Dropdown.Content role="listbox" aria-label={label} className="vk-popover vk-options vk-select-menu" align="end" sideOffset={7} collisionPadding={10}>
   <Dropdown.RadioGroup value={String(value)}>
    {options.map(o=><Dropdown.RadioItem key={String(o.props.value)} value={String(o.props.value)} disabled={o.props.disabled} role="option" aria-selected={String(o.props.value)===String(value)} className="vk-option" onSelect={()=>{setOpen(false);if(String(o.props.value)!==String(value))void onChange({target:{value:String(o.props.value)}});}}><span>{o.props.children}</span><Dropdown.ItemIndicator className="vk-check"><Check size={15}/></Dropdown.ItemIndicator></Dropdown.RadioItem>)}
   </Dropdown.RadioGroup>
  </Dropdown.Content></Dropdown.Portal>
 </Dropdown.Root>;
}
type MenuProps={disabled?:boolean;onSelect:(v:'midi'|'xml'|'mp3'|'wav')=>void};
export function ExportMenu({disabled,onSelect}:MenuProps){return <Dropdown.Root modal={false}><Dropdown.Trigger asChild><Button disabled={disabled} aria-label="Export transcription" className="vk-export"><Download size={15}/><span>Export</span><ChevronDown size={13}/></Button></Dropdown.Trigger><Dropdown.Portal container={portalContainer()}><Dropdown.Content className="vk-popover vk-options" align="end" sideOffset={7} collisionPadding={10}><Dropdown.Label className="vk-menu-label">Download transcription or audio</Dropdown.Label><Dropdown.Item className="vk-option" onSelect={()=>onSelect('midi')}>MIDI file (editable notes) <span className="vk-extension">.mid</span></Dropdown.Item><Dropdown.Item className="vk-option" onSelect={()=>onSelect('xml')}>Sheet music <span className="vk-extension">.musicxml</span></Dropdown.Item><Dropdown.Item className="vk-option" onSelect={()=>onSelect('mp3')}>Decoded piano audio <span className="vk-extension">.mp3</span></Dropdown.Item><Dropdown.Item className="vk-option" onSelect={()=>onSelect('wav')}>Decoded piano audio <span className="vk-extension">.wav</span></Dropdown.Item></Dropdown.Content></Dropdown.Portal></Dropdown.Root>;}
type RangeProps={min?:number;max:number;step?:number;value:number;disabled?:boolean;onChange:(v:number)=>void;'aria-label':string};
export function Range({min=0,max,step=.01,value,disabled,onChange,'aria-label':label}:RangeProps){return <Slider.Root className="vk-slider" min={min} max={max} step={step} value={[value]} disabled={disabled} onValueChange={v=>onChange(v[0])}><Slider.Track className="vk-slider-track"><Slider.Range className="vk-slider-range"/></Slider.Track><Slider.Thumb aria-label={label} className="vk-slider-thumb"/></Slider.Root>;}
export function Toggle({checked,onChange,'aria-label':label}:{checked:boolean;onChange:(v:boolean)=>void;'aria-label':string}){return <Switch.Root className="vk-switch" aria-label={label} checked={checked} onCheckedChange={onChange}><Switch.Thumb className="vk-switch-thumb"/></Switch.Root>;}
export function ProgressBar({value}:{value:number}){return <Progress.Root className="vk-progress" aria-label="Analysis progress" value={value}><Progress.Indicator style={{transform:'translateX(-'+(100-value)+'%)'}}/></Progress.Root>;}
type ModalProps={open:boolean;onClose:()=>void;title:string;description?:string;children:React.ReactNode};

// One same-URL history entry per open modal. Back consumes the entry, rather
// than navigating away from the current studio or library. Forward entries
// are deliberately not used to reopen a dismissed transient dialog.
const MODAL_HISTORY_KEY='__vivikeysModal';
function useModalHistory(open:boolean,onClose:()=>void){
 const close=React.useRef(onClose);close.current=onClose;
 const token=React.useRef<string|null>(null),closing=React.useRef(false);
 React.useLayoutEffect(()=>{
  if(!open)return;
  const id=crypto.randomUUID();token.current=id;closing.current=false;
  const state=history.state;
  try{history.pushState({...((state&&typeof state==='object')?state:{}),[MODAL_HISTORY_KEY]:id},'',location.href);}
  catch{token.current=null;return;}
  const pop=(event:PopStateEvent)=>{
   if(event.state?.[MODAL_HISTORY_KEY]===id)return;
   token.current=null;closing.current=false;close.current();
  };
  window.addEventListener('popstate',pop);
  return()=>{
   window.removeEventListener('popstate',pop);
   // Parent-driven closes (e.g. saving a note or installing the app) also
   // consume the entry; never step back from an unrelated history entry.
   if(token.current===id&&history.state?.[MODAL_HISTORY_KEY]===id&&!closing.current)history.back();
   token.current=null;closing.current=false;
  };
 },[open]);
 return React.useCallback(()=>{
  if(closing.current)return;
  if(token.current&&history.state?.[MODAL_HISTORY_KEY]===token.current){
   closing.current=true;history.back();
  }else{close.current();}
 },[]);
}
type Drag={pointerId:number;startY:number;started:number;distance:number};
export function Modal({open,onClose,title,description,children}:ModalProps){
 const previous=React.useRef<HTMLElement|null>(null);
 const requestClose=useModalHistory(open,onClose);
 const [offset,setOffset]=React.useState(0),[dragging,setDragging]=React.useState(false);
 const drag=React.useRef<Drag|null>(null);
 const content=React.useRef<HTMLDivElement|null>(null);
 React.useLayoutEffect(()=>{if(open){setOffset(0);setDragging(false);drag.current=null;}},[open]);
 function begin(e:React.PointerEvent<HTMLDivElement>){
  if(!window.matchMedia('(max-width:750px)').matches||!e.isPrimary||e.button!==0||drag.current||(e.target as HTMLElement).closest('button,input,select,a,[role=combobox]'))return;
  drag.current={pointerId:e.pointerId,startY:e.clientY,started:performance.now(),distance:0};
  e.currentTarget.setPointerCapture(e.pointerId);setDragging(true);
 }
 function move(e:React.PointerEvent<HTMLDivElement>){
  const d=drag.current;if(!d||d.pointerId!==e.pointerId)return;
  d.distance=Math.max(0,e.clientY-d.startY);setOffset(d.distance);
 }
 function finish(e:React.PointerEvent<HTMLDivElement>,cancel=false){
  const d=drag.current;if(!d||d.pointerId!==e.pointerId)return;
  drag.current=null;setDragging(false);
  const distance=Math.max(0,e.clientY-d.startY,d.distance);
  const velocity=distance/Math.max(1,performance.now()-d.started);
  const threshold=Math.min(120,Math.max(70,(content.current?.offsetHeight||400)*.24));
  if(!cancel&&(distance>=threshold||(distance>=36&&velocity>=.65))){
   setOffset(distance);requestClose();
  }else setOffset(0);
 }
 return <Dialog.Root open={open} onOpenChange={v=>{if(!v)requestClose();}}>
  <Dialog.Portal container={portalContainer()}>
   <Dialog.Overlay className="vk-overlay"/>
   <Dialog.Content ref={content} className="vk-modal vk-draggable-sheet"
    data-dragging={dragging?'true':undefined}
    style={{'--vk-sheet-offset':offset+'px'} as React.CSSProperties}
    onOpenAutoFocus={()=>{previous.current=document.activeElement as HTMLElement;}}
    onCloseAutoFocus={e=>{e.preventDefault();previous.current?.focus({preventScroll:true});}}
    {...(!description?{'aria-describedby':undefined}:{})}>
    <div className="vk-sheet-grab-zone" onPointerDown={begin} onPointerMove={move} onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)}>
     <div className="vk-sheet-handle" data-testid="sheet-drag-handle" aria-hidden="true"><span/></div>
     <div className="vk-modal-header"><Dialog.Title>{title}</Dialog.Title><Dialog.Close asChild><Button className="vk-close" aria-label={'Close '+title.toLowerCase()}><X size={18}/></Button></Dialog.Close></div>
    </div>
    {description&&<Dialog.Description className="vk-description">{description}</Dialog.Description>}{children}
   </Dialog.Content>
  </Dialog.Portal>
 </Dialog.Root>;
}
export function Confirm({open,onClose,onConfirm,title,description}:{open:boolean;onClose:()=>void;onConfirm:()=>void;title:string;description:string}){return <AlertDialog.Root open={open} onOpenChange={v=>{if(!v)onClose();}}><AlertDialog.Portal container={portalContainer()}><AlertDialog.Overlay className="vk-overlay"/><AlertDialog.Content className="vk-modal vk-confirm"><AlertDialog.Title>{title}</AlertDialog.Title><AlertDialog.Description className="vk-description">{description}</AlertDialog.Description><div className="vk-modal-footer"><AlertDialog.Cancel asChild><Button>Cancel</Button></AlertDialog.Cancel><AlertDialog.Action asChild><Button className="vk-danger" onClick={onConfirm}>Delete</Button></AlertDialog.Action></div></AlertDialog.Content></AlertDialog.Portal></AlertDialog.Root>;}
