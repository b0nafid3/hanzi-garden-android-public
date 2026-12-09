// Each situation uses one reply from that unit. Companion lines are captioned and translated.
const useItText = `
Greetings|2|In the school hallway|A classmate asks how you are. Say you’re doing well.|你好吗？|Nǐ hǎo ma?|How are you?|1,1,2
Polite phrases|1|A favor|Your host thanks you for helping. Reply politely.|谢谢！|Xièxie!|Thank you!|3
Introductions|0|Meeting a classmate|Introduce yourself as Xiaolin.|你叫什么名字？|Nǐ jiào shénme míngzi?|What is your name?|1,1,2,3
Yes and no|1|A mistaken identity|Someone assumes you teach here. Politely correct the assumption.|你是老师吗？|Nǐ shì lǎoshī ma?|Are you a teacher?|1,1,2,2
Counting|2|Counting books|Tell the librarian how many books you are holding. You have three.|有几本书？|Yǒu jǐ běn shū?|How many books are there?|1,1,1,2
Family|1|Looking at a photo|Point out your older sister in the family photo.|她是谁？|Tā shì shéi?|Who is she?|1,1,2
Tea and water|1|At a café|Order one cup of tea.|您喝什么？|Nín hē shénme?|What would you like to drink?|1,1,3
Basic questions|0|An unfamiliar object|You can see an object on the desk, but you don’t recognize it. Ask what it is.|请看。|Qǐng kàn.|Please look.|1,2
Possession|1|Returning a notebook|You found your classmate’s notebook. Tell them it is theirs.|这是我的吗？|Zhè shì wǒ de ma?|Is this mine?|1,1,1,1,2
Colors|1|Shopping for a gift|Ask which color the other item is.|你看这个。|Nǐ kàn zhège.|Look at this one.|1,1,3
Daily routines|1|Talking about your routine|Say that you read in the evening.|你晚上做什么？|Nǐ wǎnshang zuò shénme?|What do you do in the evening?|1,2,1,3
Telling time|0|At the bus stop|It’s three o’clock. Answer the person checking the time.|现在几点？|Xiànzài jǐ diǎn?|What time is it now?|2,1,2
Days and dates|2|At reception|Answer with today’s date, June 5.|今天几月几号？|Jīntiān jǐ yuè jǐ hào?|What’s today’s date?|2,1,1,1,2
Breakfast|2|At the breakfast table|The host offers eggs. Say you don’t eat them.|你吃鸡蛋吗？|Nǐ chī jīdàn ma?|Do you eat eggs?|1,1,2,2
Likes|0|Getting to know someone|Say that you enjoy listening to music.|你平时喜欢做什么？|Nǐ píngshí xǐhuan zuò shénme?|What do you usually enjoy doing?|1,2,2,1,3
Weather|2|Checking tomorrow’s forecast|Tell your friend it will snow tomorrow.|明天天气怎么样？|Míngtiān tiānqì zěnmeyàng?|What will the weather be like tomorrow?|2,2,4
At home|1|Someone is cooking|Tell your guest she’s cooking in the kitchen.|她在哪儿做饭？|Tā zài nǎr zuò fàn?|Where is she cooking?|1,1,2,1,2
Pets|0|Talking about pets|Tell your friend you have a cat.|你有宠物吗？|Nǐ yǒu chǒngwù ma?|Do you have a pet?|1,1,2,2
Clothes|2|In the fitting room|Tell the shop assistant this garment is too big.|这件衣服合适吗？|Zhè jiàn yīfu héshì ma?|Does this garment fit?|1,1,2,2,2
Chores|0|A call from a friend|Explain that you’re doing laundry right now.|你在做什么？|Nǐ zài zuò shénme?|What are you doing?|1,1,1,3
Directions|1|At an intersection|Ask the person to keep going straight.|我往哪边走？|Wǒ wǎng nǎbiān zǒu?|Which way should I go?|1,1,2,2
Places in town|1|Walking to the hospital|Reassure your friend that the hospital is nearby.|医院离这儿远吗？|Yīyuàn lí zhèr yuǎn ma?|Is the hospital far from here?|2,1,2,1,2
Public transport|2|On the subway|Say that you’re getting off at the next stop.|你在哪一站下车？|Nǐ zài nǎ yí zhàn xià chē?|Which stop are you getting off at?|1,1,1,1,1,1,2
Buying a ticket|1|At the ticket counter|Ask for two tickets.|您要几张票？|Nín yào jǐ zhāng piào?|How many tickets would you like?|1,1,1,1,2
At the market|0|At a fruit stand|Ask what the apples cost per jin.|您想买点儿什么？|Nín xiǎng mǎi diǎnr shénme?|What would you like to buy?|1,1,1,2,3
At a restaurant|2|After the meal|You’ve finished eating and are ready to pay. Ask for the check.|您还需要什么吗？|Nín hái xūyào shénme ma?|Do you need anything else?|1,1,2,2,2
Flavors|2|Choosing a dish|Explain that you can’t eat spicy food.|你能吃辣吗？|Nǐ néng chī là ma?|Can you eat spicy food?|1,1,1,1,2
Checking in|0|At hotel reception|Tell the clerk you booked a room.|您好，您有预订吗？|Nín hǎo, nín yǒu yùdìng ma?|Hello, do you have a reservation?|1,2,1,1,2,2
Getting lost|2|Directions were too quick|Ask the person to say the directions one more time.|一直走，再往右转。|Yìzhí zǒu, zài wǎng yòu zhuǎn.|Go straight, then turn right.|2,2,1,1,1,2
Comfort and help|1|A missing phone|Explain that you can’t find your phone.|你在找什么？|Nǐ zài zhǎo shénme?|What are you looking for?|1,1,1,3
Friends|2|Lunchtime|Suggest eating together.|你中午有空吗？|Nǐ zhōngwǔ yǒu kòng ma?|Are you free at lunchtime?|1,2,1,1,2
Making invitations|2|An invitation you can’t accept|Decline because you’re busy today.|你今天有空吗？|Nǐ jīntiān yǒu kòng ma?|Are you free today?|1,2,1,1,2
School|0|After class|Say you’re studying Chinese.|你最近在学什么？|Nǐ zuìjìn zài xué shénme?|What are you studying lately?|1,2,1,1,3
At work|1|Checking your schedule|Say that you have a meeting this afternoon.|你下午有安排吗？|Nǐ xiàwǔ yǒu ānpái ma?|Do you have anything planned this afternoon?|1,2,1,2,2
On the phone|2|A bad connection|You missed what they said. Tell them you didn’t hear clearly.|你听清楚了吗？|Nǐ tīng qīngchu le ma?|Did you hear that clearly?|1,1,2,1,2
Going online|2|Sharing a document|Ask the other person to send the document to you.|我找到文件了。|Wǒ zhǎodào wénjiàn le.|I found the document.|1,2,2,2
Hobbies|0|Talking about music|Say you know how to play the piano.|你会弹钢琴吗？|Nǐ huì tán gāngqín ma?|Can you play the piano?|1,1,1,2,2
Sports|2|Planning an exercise routine|Say that you run every week.|你多久跑一次步？|Nǐ duō jiǔ pǎo yí cì bù?|How often do you go running?|1,1,1,1,1,1,2
Feeling sick|0|At a clinic|Tell the doctor you have a headache.|你哪儿不舒服？|Nǐ nǎr bù shūfu?|Where are you feeling unwell?|1,2,1,3
Good wishes|0|At a birthday party|Wish the person a happy birthday.|今天是我的生日。|Jīntiān shì wǒ de shēngrì.|Today is my birthday.|2,1,1,1,3
Weekend plans|1|Making weekend plans|Tell your friend you plan to go hiking.|周末你有什么打算？|Zhōumò nǐ yǒu shénme dǎsuàn?|What are your plans for the weekend?|2,1,1,2,3
Past experiences|1|Talking about travel|Say you have never been to Beijing.|你去过北京吗？|Nǐ qùguo Běijīng ma?|Have you been to Beijing?|1,2,2,2
Finished actions|1|Checking a writing assignment|Say that you haven’t finished writing yet.|你写完了吗？|Nǐ xiěwán le ma?|Have you finished writing?|1,2,1,2
Comparisons|0|Talking about the weather|Tell your friend today is colder than yesterday.|今天和昨天比怎么样？|Jīntiān hé zuótiān bǐ zěnmeyàng?|How does today compare with yesterday?|2,1,2,1,4
Reasons|0|A missed outing|Tell your friends you didn’t go because it rained.|你昨天怎么没去？|Nǐ zuótiān zěnme méi qù?|How come you didn’t go yesterday?|1,2,2,1,2
Making choices|1|Offered a drink|Say either tea or coffee works for you.|你喝茶还是咖啡？|Nǐ hē chá háishi kāfēi?|Would you like tea or coffee?|1,1,1,2,3
Trying things|2|Making a decision|You need time to decide. Say you’ll think about it.|你现在能决定吗？|Nǐ xiànzài néng juédìng ma?|Can you decide now?|1,2,1,2,2
Doing two things|0|A walk with headphones|Say you listen to music while you walk.|你走路的时候做什么？|Nǐ zǒulù de shíhou zuò shénme?|What do you do while you walk?|1,2,1,2,1,3
Habit and frequency|0|Talking about tea|Say you drink tea every day.|你多久喝一次茶？|Nǐ duō jiǔ hē yí cì chá?|How often do you drink tea?|1,1,1,1,1,1,2
Changes|0|The end of winter|Say that the weather is getting warmer.|最近天气有什么变化？|Zuìjìn tiānqì yǒu shénme biànhuà?|How has the weather changed recently?|2,2,1,2,3
Conditions|1|An open invitation|Invite your friend to come see you if they’re free.|我还不知道有没有空。|Wǒ hái bù zhīdào yǒu méiyǒu kòng.|I don’t know yet whether I’ll be free.|1,1,1,2,1,2,2
Sequence|2|Getting ready for a trip|Say you’ll eat first and then set off.|我们吃完饭再出发吗？|Wǒmen chīwán fàn zài chūfā ma?|Will we set off after we eat?|2,2,1,1,2,2
Describing performance|2|After a performance|Compliment her singing.|她唱得怎么样？|Tā chàng de zěnmeyàng?|How well does she sing?|1,1,1,4
Making things happen|0|A noisy hallway|Ask the other person to shut the door.|外面太吵了。|Wàimiàn tài chǎo le.|It’s too noisy outside.|2,1,1,2
Unexpected outcomes|2|A missing bicycle|Report that the bicycle was stolen.|你的自行车怎么不见了？|Nǐ de zìxíngchē zěnme bú jiàn le?|What happened to your bicycle?|1,1,3,2,1,1,2
Advice|0|Getting to the airport|Tell your friend it would be best to leave early.|去机场的路上可能会堵车。|Qù jīchǎng de lù shang kěnéng huì dǔchē.|There could be traffic on the way to the airport.|1,2,1,1,1,2,1,3
Concessions|1|A distant destination|Agree that it’s far, but say it’s worth going.|那儿是不是太远了？|Nàr shì bu shì tài yuǎn le?|Isn’t that place too far away?|2,1,1,1,1,1,2
Opinions|2|A group discussion|Tell the person you agree with their opinion.|我觉得应该先试试。|Wǒ juéde yīnggāi xiān shìshi.|I think we should try it first.|1,2,2,1,3
Preferences|2|An offer of coffee|Say that you prefer tea to coffee.|你更喜欢咖啡还是茶？|Nǐ gèng xǐhuan kāfēi háishi chá?|Do you prefer coffee or tea?|1,1,2,2,2,2
Telling a story|1|Retelling a first meeting|Explain that you became friends later.|你们后来怎么样了？|Nǐmen hòulái zěnmeyàng le?|What happened between you two after that?|2,2,3,2
Expressing uncertainty|1|A claim you doubt|Say that the claim isn’t necessarily correct.|网上都这么说。|Wǎngshàng dōu zhème shuō.|That’s what everyone online says.|2,1,2,2
Supporting a claim|2|Asking for evidence|Ask what evidence supports the other person’s view.|我认为这个办法一定有用。|Wǒ rènwéi zhège bànfǎ yídìng yǒuyòng.|I think this approach will definitely work.|1,2,2,2,2,3
Negotiating priorities|0|Delayed departure|Recommend setting off instead of continuing to wait.|我们还要继续等吗？|Wǒmen hái yào jìxù děng ma?|Should we keep waiting?|2,1,1,2,1,2
Offering a compromise|1|A disagreement|Ask whether each side can give a little.|我们谁也说服不了谁。|Wǒmen shéi yě shuōfú bùliǎo shéi.|Neither of us can persuade the other.|2,1,1,2,2,2
Clarifying misunderstandings|0|A misread suggestion|Clarify that what you mean is you need more time.|你是说这个计划不行吗？|Nǐ shì shuō zhège jìhuà bù xíng ma?|Are you saying this plan won’t work?|1,1,1,2,2,1,1,2
Register and politeness|0|Double-checking a booking|Politely ask the clerk to confirm it once more.|您的预订已经登记好了。|Nín de yùdìng yǐjīng dēngjì hǎo le.|Your reservation has been registered.|1,1,2,2,2,1,2
Explaining trade-offs|0|Picking a service|Mention that it’s convenient, though it’s also fairly expensive.|你怎么看这个服务？|Nǐ zěnme kàn zhège fúwù?|What do you think of this service?|1,2,1,2,3
Describing gradual change|0|Settling into a new city|Say that you’ve gradually become used to life here.|你现在习惯这里的生活了吗？|Nǐ xiànzài xíguàn zhèlǐ de shēnghuó le ma?|Are you used to life here now?|1,2,2,2,1,2,1,2
Hypotheticals|0|Trying a risky idea|Say the idea is worth trying even if it fails.|要是失败了怎么办？|Yàoshi shībài le zěnme bàn?|What if it fails?|2,2,1,2,2
Summarizing|2|At the end of a meeting|Ask the presenter to recap the main points.|今天就讲到这里。|Jīntiān jiù jiǎng dào zhèlǐ.|That’s all for today.|2,1,1,1,3
Giving an interview|0|Explaining a decision|Explain that you stayed because the team was great.|你为什么决定留下来？|Nǐ wèishénme juédìng liú xiàlái?|Why did you decide to stay?|1,3,2,1,3
Reading the news|1|An unconfirmed result|Say that the result still needs to be confirmed.|这个结果已经确认了吗？|Zhège jiéguǒ yǐjīng quèrèn le ma?|Has this result been confirmed yet?|2,2,2,2,1,2
Retelling someone’s view|0|Reporting a colleague’s concern|Say that, in her view, the risk is too great.|她怎么看这个风险？|Tā zěnme kàn zhège fēngxiǎn?|How does she see this risk?|1,2,1,2,3
Building a narrative|1|Keeping a story going|Tell the listener that the story didn’t end there.|事情就这样结束了吗？|Shìqing jiù zhèyàng jiéshù le ma?|Did things end just like that?|2,1,2,2,1,2
Holding a discussion|1|Talking past each other|Gently suggest that you seem to be discussing two different issues.|我们为什么一直说不到一块儿去？|Wǒmen wèishénme yìzhí shuō bú dào yí kuàir qù?|Why do we keep talking past one another?|2,3,2,1,1,1,1,2,2
`;

const unitSituations = Object.fromEntries(useItText.trim().split('\n').map(line=>{
  const [unit,index,title,instruction,lineZh,py,en,groups] = line.split('|');
  return [unit,{index:Number(index),title,instruction,prompt:{zh:lineZh,py,en,groups:groups.split(',').map(Number)}}];
}));
