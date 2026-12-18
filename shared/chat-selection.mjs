export function chatSelection(value){return value.startsWith('private:')?{audience:'private',recipientId:value.slice(8)}:{audience:value};}
export function privateMessageLabel(message){return message.audience==='private'||message.audience==='gm'?`Privado${message.recipientName?' · '+message.recipientName:message.audience==='gm'?' · GM':''}`:message.audience==='self'?'Solo yo':'';}
