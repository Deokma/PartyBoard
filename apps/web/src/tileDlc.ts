import type {PublicGame,GamePlayer,PieceKind} from '../../../packages/games/tile-kingdom/src/index';

export type PieceAvailabilityReason='ready'|'empty'|'deployed'|'no-feature'|'own-city-road'|'own-field'|'simplified';
export interface PieceChoice {piece:PieceKind;available:boolean;reason:PieceAvailabilityReason}
/** The server remains the source of legal moves. This helper only explains why
 * a visible piece cannot currently be selected; it never invents a legal move. */
export function tilePieceChoices(game:Pick<PublicGame,'expansions'|'meepleOptions'|'pieceOptions'>, player:GamePlayer|undefined,simplified:boolean):PieceChoice[]{
 const kinds:PieceKind[]=['normal'];
 if(game.expansions?.inns)kinds.push('large');
 if(game.expansions?.traders)kinds.push('builder','pig');
 const options=game.pieceOptions??{normal:game.meepleOptions};
 return kinds.map(piece=>{
   const reason:PieceAvailabilityReason=piece==='pig'&&simplified?'simplified':
     piece==='normal'&&!(player?.meeples)?'empty':
     piece!=='normal'&&!player?.[piece]?'deployed':
     options[piece]?.length?'ready':
     piece==='builder'?'own-city-road':piece==='pig'?'own-field':'no-feature';
   return {piece,available:reason==='ready',reason};
 });
}
export const pieceLabels={
 ru:{normal:'Обычная',large:'Большая',builder:'Строитель',pig:'Свинка'},
 en:{normal:'Regular',large:'Large',builder:'Builder',pig:'Pig'}
};
export const pieceDescriptions={
 ru:{normal:'1 влияние',large:'2 влияния',builder:'Второй ход',pig:'+1 за город'},
 en:{normal:'1 influence',large:'2 influence',builder:'Extra turn',pig:'+1 per city'}
};
export const pieceReasonLabels:Record<'ru'|'en',Record<PieceAvailabilityReason,string>>={
 ru:{ready:'Доступна',empty:'Все фигурки на поле',deployed:'На поле', 'no-feature':'Нет свободного объекта',
 'own-city-road':'Нужно продолжить свой город или дорогу','own-field':'Нужно продолжить своё поле',simplified:'Поля отключены'},
 en:{ready:'Available',empty:'All meeples on board',deployed:'On the board','no-feature':'No unoccupied feature',
 'own-city-road':'Extend your city or road','own-field':'Extend your own field',simplified:'Fields disabled'}
};
export const placePieceLabels={
 ru:{normal:'Поставить фигурку',large:'Поставить большую фигурку',builder:'Поставить строителя',pig:'Поставить свинку'},
 en:{normal:'Place meeple',large:'Place large meeple',builder:'Place builder',pig:'Place pig'}
};
