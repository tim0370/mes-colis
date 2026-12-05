// Prénoms courants en France (toutes générations), sans accents et en minuscules.
// Sert à repérer le prénom du client parmi tout ce qui est écrit sur l'étiquette.
const LISTE = `
aaron abdel abdelkader abdou abdoulaye abel abigail adam adel adele adeline adil adrian adriana adrien agathe agnes ahmed aicha aida aimee alain alan alba albane albert alberto alex alexandra alexandre alexia alexis alfred ali alia alice alicia aline alix alois aloise alphonse amadou amandine amaury ambre amelia amelie amina amine amir amira amos amy ana anais anatole andre andrea andree andres ange angel angela angele angelina angelique angelo anis anissa anna annabelle anne annette annick annie anouk anthony antoine antoinette antonin antonio apolline arthur arnaud armand armelle arsene asma assia astrid audrey augustin aurelie aurelien aurore axel axelle aya ayoub aymeric
baptiste barbara basile bastien beatrice benedicte benjamin benoit berangere bernadette bernard bertrand blanche brigitte bruno
camille capucine carine carla carmen carole caroline cassandra catherine cecile celeste celia celine cesar chantal charles charlie charline charlotte chloe christel christelle christian christiane christine christophe claire clara clarisse claude claudette claudine claudia clea clement clementine cloe clotilde colette coline colin come constance corentin corinne cyril cyrille
dalila damien daniel daniele danielle david deborah delphine denis denise diane didier dimitri djamel dominique dorian dorothee driss dylan
eden edgar edith edouard eleonore elena eliane elias elie elisa elisabeth elise eliott ella elodie eloise elsa elyes emeline emile emilie emilien emma emmanuel emmanuelle enzo eric erica erwan esteban estelle esther ethan etienne eugene eugenie eva eve evelyne evan
fabien fabienne fabrice fanny farah farid fatima fatou fatoumata faustine felix ferdinand fernand fernande fernando florence florent florian francine francis franck francois francoise frederic frederique
gabin gabriel gabriella gabrielle gael gaelle gaetan gaspard gauthier genevieve georges georgette gerald gerard germain germaine ghislaine gilbert gilberte gilles ginette gisele gregoire gregory guillaume gustave guy guylaine
habib hafsa hakim halima hamid hamza hannah hassan hector helene henri henriette herve hicham hugo hugues
ibrahim ilan ilyes ilyas imane imen ines irene iris isaac isabelle isaure ismael ismail ivan
jacqueline jacques jade jean jeanne jeannine jennifer jeremie jeremy jessica jessy joachim joel joelle johan johanna john jonathan jordan jose josee joseph josephine josette josiane jules julia julian julie julien juliette justin justine
kader kahina karim karima karine katia kelly kenza kevin khadija killian kylian
laetitia lalie lamia laura laure laurence laurent lea leandre leila lena leni leo leon leonard leonie leopold liam lila lilian liliane lilou lily lina linda line lionel lisa lison livia loic lola lorena lorenzo louane loubna louis louisa louise louna luc luca lucas lucie lucien lucienne lucille lucy ludivine ludovic luna lyna lyes
madeleine madison mael maelle maeva magali maite malak malik malika manel manon manuel manuela marc marceau marcel marcelle margaux marguerite maria mariam marianne marie marielle marina marine mario marion marius marjorie marlene marthe martin martine maryam maryse mathias mathieu mathilde mathis matteo mattheo matthieu maud maurice max maxence maxime maya mehdi melanie melissa melodie mia michael michel micheline michele mickael milan mila mohamed mohammed moussa morgane mounir muriel myriam
nabil nadia nadine naima nais naomi nassim nathalie nathan nelly nicolas nicole nina noa noah noe noel noelle noemie nora norbert nour
octave odette odile olivia olivier omar oceane oscar
pascal pascale patrice patricia patrick paul paule paulette pauline perrine philippe pierre pierrette priscilla
quentin
rachel rachid rafael raphael raphaelle raymond raymonde rayan rebecca regine regis remi remy renaud rene renee riad richard robert robin rodolphe roger roland romain romane rose rosine roxane ruben ryan
sabine sabrina sacha safia salma salome sami samia samir samuel samy sandra sandrine sara sarah sebastien serge severine sofia sofiane solange solene sonia sophie stephane stephanie suzanne suzette sylvain sylvie sylviane
tania tatiana teo theo theophile thibault thibaut thierry thomas tiago tim timeo timothee tom tony tristan
ugo
valentin valentine valerie vanessa vera veronique victor victoria victorine vincent violette virginie vivien viviane
william wassim walid
xavier
yacine yanis yann yannick yasmine yassine yohan youssef yves yvette yvonne
zakaria zelie zineb zoe zohra
`;

export const PRENOMS = new Set(LISTE.split(/\s+/).filter(Boolean));
