# memo
## Development plan
### version 1.1 <- Done
* Selectable Auto complete with miss type or no miss 
* settings on popup screen

### version 1.2
* Auto complete support for R Mode.

### version 1.3 <- Done
* Support learning time camouflage
* variable time with random
* settings on popup screen

### version 1.4
* start button can click "続ける" button

### version 2.0
* Support Full Auto Complete

## learning time camouflage

### cfc data style

make randomise and setting value edit from popup

* V Mode    **Worked!**
  * tango_data_manipulate.cfc　　　
  
    method=save_progress_up&data=%7B%22au_token%22%3A%22au_token123456789hogehoge%22%2C%22word_no%22%3A%223395%22%2C%22learn_time%22%3A4%2C%22ok_flag%22%3A1%2C%22repeat_flag%22%3A%22%22%2C%22save_type%22%3A0%2C%22answer%22%3A%2280%E3%80%8180%E3%81%AE%22%7D



* G Mode  **Worked!**
  * data_manipulate.cfc
  method=save_answer_s&data=%7B%22au_token%22%3A%22au_token123456789hogehoge%22%2C%22question_no%22%3A%2220013717%22%2C%22learn_time%22%3A2%2C%22ok_flag%22%3A1%2C%22answer%22%3A%22%5Cn%5Cn++++++++++++++%3Cresult%3E%5Cn++++++++++++++++++%3Canswer%3EAndy+hasn%26%2339%3Bt+visited+his+uncle+for%3C%2Fanswer%3E%5Cn++++++++++++++++++%3Ccorrect%3Etrue%3C%2Fcorrect%3E%5Cn++++++++++++++%3C%2Fresult%3E%5Cn%5Cn++++++++++++++%22%2C%22save_type%22%3A0%7D

* D Mode  **Worked!**
  * data_manipulate.cfc
  method=write_answer_au&au_token=au_token123456789hogehoge&question_no=230017068&skill_type=2&learning_time=6&answer=&correct_flag=3&score=0&totalscore=0&save_type=1&sound_cnt=1&miss_cnt=5

* L Mode  **Worked!**
  * data_manipulate.cfc
  method=write_answer_au&au_token=au_token123456789hogehoge&question_no=20000342&skill_type=2&learning_time=3&answer=%3Cresult%3E%3Ccount%3E9%3C%2Fcount%3E%3C%2Fresult%3E&correct_flag=5&score=100&totalscore=100&save_type=1 

* R Mode  **Worked!**
  * data_manipulate.cfc
  method=write_answer_au&au_token=au_tokenB1BC37BEFB2123118D17B0D1A197CA85&question_no=2063&skill_type=1&learning_time=11&answer=%0A%0A++++++++++++++%3Cresult%3E%0A++++++++++++++++++%3Canswer%3E3%3C%2Fanswer%3E%0A++++++++++++++++++%3Ccorrect%3Etrue%3C%2Fcorrect%3E%0A++++++++++++++%3C%2Fresult%3E%0A%0A++++++++++++++&correct_flag=1&score=50&totalscore=100&save_type=1


* all mode send by each questions
* R mode includes few questions on the same screen. this cases is click done or next button to send this data for each time by questions

### time
s1 2121212212
s2 43933842