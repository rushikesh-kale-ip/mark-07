export const themeKey='mark07:theme'
export const themeColor={light:'#e0d9f4',dark:'#14172b'}
export function getTheme(){
  try{return localStorage.getItem(themeKey)==='dark'?'dark':'light'}catch{return 'light'}
}
export function applyTheme(theme){
  const value=theme==='dark'?'dark':'light'
  document.documentElement.dataset.theme=value
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',themeColor[value])
  try{localStorage.setItem(themeKey,value)}catch{}
}
