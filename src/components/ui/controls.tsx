import * as React from 'react';
import * as Select from '@radix-ui/react-select';
import * as Dialog from '@radix-ui/react-dialog';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import * as Slider from '@radix-ui/react-slider';
import * as Switch from '@radix-ui/react-switch';
import * as Dropdown from '@radix-ui/react-dropdown-menu';
import * as Progress from '@radix-ui/react-progress';
import {Check,ChevronDown,ChevronUp,Download,X} from 'lucide-react';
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
export function SelectField({value,onChange,children,disabled,'aria-label':label,className}:SelectProps){
 const options=React.Children.toArray(children).filter(React.isValidElement) as Option[];
 return <Select.Root value={String(value)} onValueChange={v=>void onChange({target:{value:v}})} disabled={disabled}>
  <Select.Trigger aria-label={label} className={clsx('vk-button vk-select',className)}><Select.Value/><Select.Icon asChild><ChevronDown size={14}/></Select.Icon></Select.Trigger>
  <Select.Portal container={portalContainer()}><Select.Content className="vk-popover" position="popper" sideOffset={7} align="end" collisionPadding={10}>
   <Select.ScrollUpButton className="vk-scroll"><ChevronUp size={14}/></Select.ScrollUpButton><Select.Viewport className="vk-options">
    {options.map(o=><Select.Item key={String(o.props.value)} value={String(o.props.value)} disabled={o.props.disabled} className="vk-option"><Select.ItemText>{o.props.children}</Select.ItemText><Select.ItemIndicator className="vk-check"><Check size={15}/></Select.ItemIndicator></Select.Item>)}
   </Select.Viewport><Select.ScrollDownButton className="vk-scroll"><ChevronDown size={14}/></Select.ScrollDownButton>
  </Select.Content></Select.Portal>
 </Select.Root>;
}
type MenuProps={disabled?:boolean;onSelect:(v:'midi'|'xml')=>void};
export function ExportMenu({disabled,onSelect}:MenuProps){return <Dropdown.Root><Dropdown.Trigger asChild><Button disabled={disabled} aria-label="Export transcription" className="vk-export"><Download size={15}/><span>Export</span><ChevronDown size={13}/></Button></Dropdown.Trigger><Dropdown.Portal container={portalContainer()}><Dropdown.Content className="vk-popover vk-options" align="end" sideOffset={7} collisionPadding={10}><Dropdown.Label className="vk-menu-label">Download transcription</Dropdown.Label><Dropdown.Item className="vk-option" onSelect={()=>onSelect('midi')}>MIDI file <span className="vk-extension">.mid</span></Dropdown.Item><Dropdown.Item className="vk-option" onSelect={()=>onSelect('xml')}>Sheet music <span className="vk-extension">.musicxml</span></Dropdown.Item></Dropdown.Content></Dropdown.Portal></Dropdown.Root>;}
type RangeProps={min?:number;max:number;step?:number;value:number;disabled?:boolean;onChange:(v:number)=>void;'aria-label':string};
export function Range({min=0,max,step=.01,value,disabled,onChange,'aria-label':label}:RangeProps){return <Slider.Root className="vk-slider" min={min} max={max} step={step} value={[value]} disabled={disabled} onValueChange={v=>onChange(v[0])}><Slider.Track className="vk-slider-track"><Slider.Range className="vk-slider-range"/></Slider.Track><Slider.Thumb aria-label={label} className="vk-slider-thumb"/></Slider.Root>;}
export function Toggle({checked,onChange,'aria-label':label}:{checked:boolean;onChange:(v:boolean)=>void;'aria-label':string}){return <Switch.Root className="vk-switch" aria-label={label} checked={checked} onCheckedChange={onChange}><Switch.Thumb className="vk-switch-thumb"/></Switch.Root>;}
export function ProgressBar({value}:{value:number}){return <Progress.Root className="vk-progress" aria-label="Analysis progress" value={value}><Progress.Indicator style={{transform:'translateX(-'+(100-value)+'%)'}}/></Progress.Root>;}
type ModalProps={open:boolean;onClose:()=>void;title:string;description?:string;children:React.ReactNode};
export function Modal({open,onClose,title,description,children}:ModalProps){const previous=React.useRef<HTMLElement|null>(null);return <Dialog.Root open={open} onOpenChange={v=>{if(!v)onClose();}}><Dialog.Portal container={portalContainer()}><Dialog.Overlay className="vk-overlay"/><Dialog.Content className="vk-modal" onOpenAutoFocus={()=>{previous.current=document.activeElement as HTMLElement;}} onCloseAutoFocus={e=>{e.preventDefault();previous.current?.focus();}} aria-describedby={description?undefined:undefined}><div className="vk-modal-header"><Dialog.Title>{title}</Dialog.Title><Dialog.Close asChild><Button className="vk-close" aria-label={'Close '+title.toLowerCase()}><X size={18}/></Button></Dialog.Close></div>{description&&<Dialog.Description className="vk-description">{description}</Dialog.Description>}{children}</Dialog.Content></Dialog.Portal></Dialog.Root>;}
export function Confirm({open,onClose,onConfirm,title,description}:{open:boolean;onClose:()=>void;onConfirm:()=>void;title:string;description:string}){return <AlertDialog.Root open={open} onOpenChange={v=>{if(!v)onClose();}}><AlertDialog.Portal container={portalContainer()}><AlertDialog.Overlay className="vk-overlay"/><AlertDialog.Content className="vk-modal vk-confirm"><AlertDialog.Title>{title}</AlertDialog.Title><AlertDialog.Description className="vk-description">{description}</AlertDialog.Description><div className="vk-modal-footer"><AlertDialog.Cancel asChild><Button>Cancel</Button></AlertDialog.Cancel><AlertDialog.Action asChild><Button className="vk-danger" onClick={onConfirm}>Delete</Button></AlertDialog.Action></div></AlertDialog.Content></AlertDialog.Portal></AlertDialog.Root>;}
