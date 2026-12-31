import '@fontsource/lora/700.css';
import '@fontsource-variable/nunito-sans';
import './party.css';

const strings = {
  ru: { title:'PartyBoard Party — Скоро', gamesNav:'Игры', soon:'Скоро', firstLook:'ПЕРВЫЙ ВЗГЛЯД', previewTitle:'Абсурдный суд', eyebrow:'НОВЫЙ ФОРМАТ', description:'Больше смеха, неожиданных ответов и безумных моментов. Игры для вечеринок, в которые можно войти с телефона. Мы ещё готовим их к запуску.', games:'К настольным играм', back:'На главную', footer:'Игры для друзей' },
  en: { title:'PartyBoard Party — Coming soon', gamesNav:'Games', soon:'Coming soon', firstLook:'FIRST LOOK', previewTitle:'Absurd Court', eyebrow:'A NEW WAY TO PLAY', description:'More laughs, unexpected answers, and unforgettable moments. Party games you can join from your phone. We’re still getting them ready for launch.', games:'Explore board games', back:'Back to home', footer:'Games for friends' },
};
type Language = keyof typeof strings;
let language:Language='ru';
try { if (localStorage.getItem('partyboard.language')==='en') language='en'; } catch { /* Local storage may be unavailable. */ }
const toggle=document.querySelector<HTMLButtonElement>('#language')!;
function render(){
  document.documentElement.lang=language;
  document.title=strings[language].title;
  for(const node of document.querySelectorAll<HTMLElement>('[data-copy]')){
    const key=node.dataset.copy as keyof typeof strings.ru;
    node.textContent=strings[language][key];
  }
  toggle.textContent=language==='ru'?'EN':'RU';
  toggle.setAttribute('aria-label',language==='ru'?'English':'Русский');
}
toggle.addEventListener('click',()=>{
  language=language==='ru'?'en':'ru';
  try{localStorage.setItem('partyboard.language',language)}catch{/* optional */}
  render();
});
render();
