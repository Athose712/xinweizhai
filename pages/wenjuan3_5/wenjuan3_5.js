Page({
  data: {
    mainProgress: (6 / 7) * 100, // 主进度条从6/7开始
    formProgress: 0, // 体质测评内部进度条
    answers: {}, // 存储用户答案
    showModal: false, // 控制弹窗显示
    quizData: [
      {
        id: 9,
        question: "您的睡眠质量如何？",
        options: [
          { value: "A", text: "A. 经常感到身重困倦，嗜睡懒动" },//痰湿 3
          { value: "B", text: "B. 睡眠质量很好，容易入睡" },//平和 3
          { value: "C", text: "C. 入睡困难，容易心烦失眠" },//阴虚 2
          { value: "D", text: "D. 睡眠偏多，精神不振" }//阳虚 2
        ]
      },
      {
        id: 10,
        question: "您通常会出现什么类型的过敏症状？",
        options: [
          { value: "A", text: "A. 皮肤易出现风团、寻麻疹" },//特禀 3
          { value: "B", text: "B. 皮肤干燥粗糙，易有瘀斑" },//血瘀 2
          { value: "C", text: "C. 容易哮喘" },//特禀 3
          { value: "D", text: "D. 通常没有过敏症状" }//平和 2
        ]
      }
    ]
  },

  onLoad() {
    console.log('wenjuan3_5 页面加载完成');
  },

  onShow() {
    this.updateProgress();
  },

  // 处理单选框变化
  onRadioChange(e) {
    const questionId = parseInt(e.currentTarget.dataset.qid);
    const selectedValue = e.detail.value;
    const question = this.data.quizData.find(q => q.id === questionId);
    const selectedOption = question.options.find(opt => opt.value === selectedValue);
    
    console.log(`问题${questionId}选择了:`, selectedOption.text);
    
    this.setData({
      [`answers.${questionId}`]: {
        value: selectedOption.value,
        text: selectedOption.text
      }
    }, this.updateProgress);
  },

  // 获取选项显示文本
  getOptionText(questionId) {
    const answer = this.data.answers[questionId];
    return answer ? answer.text : '请选择';
  },

  // 更新进度条
  updateProgress() {
    const answeredCount = Object.keys(this.data.answers).length;
    const totalQuestions = this.data.quizData.length;
    
    // 体质测评内部进度条：每完成一个问题前进50%
    const formProgress = (answeredCount / totalQuestions) * 100;
    
    // 主进度条：2个问题都完成后从6/7跳转到100%（完成）
    let mainProgress = (6 / 7) * 100; // 默认6/7
    if (answeredCount === totalQuestions) {
      mainProgress = 100; // 完成后100%
    }
    
    this.setData({
      formProgress,
      mainProgress
    });
    
    console.log(`进度更新: 已回答${answeredCount}/${totalQuestions}题, 内部进度:${formProgress}%, 主进度:${mainProgress}%`);
  },

  // 返回wenjuan3_4
  prevPage() {
    wx.navigateBack();
  },

  // 完成按钮点击
  completeQuiz() {
    // 检查是否所有问题都已回答
    const answeredCount = Object.keys(this.data.answers).length;
    const totalQuestions = this.data.quizData.length;
    
    if (answeredCount < totalQuestions) {
      wx.showToast({
        title: '请完成所有问题',
        icon: 'none'
      });
      return;
    }
    
    // 显示完成弹窗
    this.setData({
      showModal: true
    });
  },

  // 关闭弹窗
  hideModal() {
    this.setData({
      showModal: false
    });
  },

  // 返回首页
  async goToHomepage() {
    // 保存问卷数据到LeanCloud
    try {
      const AV = require('../../libs/av-core-min.js');
      const currentUser = AV.User.current();
      
      if (currentUser) {
        // 收集并处理所有问卷数据
        const processedData = this.processAllAnswers();
        
        // 创建用户档案记录
        const UserProfile = AV.Object.extend('UserProfile');
        const userProfile = new UserProfile();
        userProfile.set('user', currentUser);
        
        // 按照要求的结构存储数据
        userProfile.set('gender', processedData.gender);
        userProfile.set('age', processedData.age);
        userProfile.set('height', processedData.height);
        userProfile.set('weight', processedData.weight);
        userProfile.set('healthcondition', processedData.healthcondition);
        userProfile.set('bmi', processedData.bmi);
        userProfile.set('eatandhealth_ques', processedData.eatandhealth_ques);
        userProfile.set('eatandhealth', processedData.eatandhealth);
        userProfile.set('bodycondition_ques', processedData.bodycondition_ques);
        userProfile.set('bodyconditionscore', processedData.bodyconditionscore);
        userProfile.set('bodycondition', processedData.bodycondition);
        userProfile.set('completedAt', new Date());
        
        await userProfile.save();
        console.log('用户问卷数据已保存到LeanCloud');
        console.log('保存的数据结构:', processedData);
      }
    } catch (error) {
      console.error('保存问卷数据失败:', error);
    }
    
    wx.reLaunch({
      url: '/pages/homepage/homepage'
    });
  },

  // 处理所有问卷数据，按照要求的结构组织
  processAllAnswers() {
    const storage = wx.getStorageSync('questionnaire_answers') || {};
    // 添加当前页面的答案
    storage['wenjuan3_5'] = this.data.answers;
    
    const indexData = storage.index || {};
    const wenjuan2Data = storage.wenjuan2 || {};
    
    // 计算BMI
    const height = parseFloat(indexData.height) || 0;
    const weight = parseFloat(indexData.weight) || 0;
    const bmi = height > 0 ? (weight / Math.pow(height / 100, 2)).toFixed(2) : 0;
    
    // 整理wenjuan2的问题和答案
    const eatandhealth_ques = {
      dietaryView: {
        question: "饮食观念",
        answer: wenjuan2Data.dietaryView,
        otherText: wenjuan2Data.otherText
      },
      flavors: {
        question: "口味偏好评分",
        answer: wenjuan2Data.flavors
      },
      meatVegRatio: {
        question: "荤素搭配偏好",
        answer: wenjuan2Data.meatVegRatio
      }
    };
    
    // 整理体质测评问题和答案
    const bodycondition_ques = {};
    
    // 合并所有体质测评问卷的数据
    ['wenjuan3_1', 'wenjuan3_2', 'wenjuan3_3', 'wenjuan3_4', 'wenjuan3_5'].forEach(pageKey => {
      const pageData = storage[pageKey] || {};
      Object.keys(pageData).forEach(questionId => {
        const questionNum = parseInt(questionId);
        const questionText = this.getQuestionText(questionNum);
        bodycondition_ques[`question_${questionNum}`] = {
          question: questionText,
          answer: pageData[questionId]
        };
      });
    });
    
    // 处理饮食健康数据
    const eatandhealth = this.processEatAndHealthData(wenjuan2Data);
    
    // 计算体质分数
    const bodyconditionscore = this.calculateConstitutionScores(storage);
    
    // 获取主要体质和建议
    const bodycondition = this.generateConstitutionAdvice(bodyconditionscore);
    
    return {
      gender: indexData.gender || '',
      age: parseInt(indexData.age) || 0,
      height: parseInt(indexData.height) || 0,
      weight: parseInt(indexData.weight) || 0,
      healthcondition: indexData.medicalHistory || '',
      bmi: parseFloat(bmi) || 0,
      eatandhealth_ques: eatandhealth_ques,
      eatandhealth: eatandhealth,
      bodycondition_ques: bodycondition_ques,
      bodyconditionscore: bodyconditionscore,
      bodycondition: bodycondition
    };
  },

  // 处理饮食健康数据
  processEatAndHealthData(wenjuan2Data) {
    // 1. 处理饮食观念
    const dietaryViewMap = {
      'enjoyment': '饮食是生活乐趣，绝不将就',
      'survival': '吃饭只是为了生存，简单就好',
      'novelty': '喜欢尝试新奇食物，追求新鲜感',
      'comfortZone': '只吃熟悉的食物，待在舒适区',
      'other': wenjuan2Data.otherText || '其他'
    };
    
    const dietaryView = dietaryViewMap[wenjuan2Data.dietaryView] || '未选择';
    
    // 2. 处理口味偏好
    const flavorPreferences = this.analyzeFlavors(wenjuan2Data.flavors || []);
    
    // 3. 处理荤素喜好
    const meatVegPreference = this.analyzeMeatVegRatio(wenjuan2Data.meatVegRatio || 50);
    
    return {
      dietaryView: dietaryView,
      flavorPreference: flavorPreferences,
      meatVegPreference: meatVegPreference
    };
  },

  // 分析口味偏好
  analyzeFlavors(flavors) {
    const liked = []; // 喜爱的口味 (4-5分)
    const disliked = []; // 讨厌的口味 (1-2分)
    const neutral = []; // 无明显偏好 (3分)
    
    flavors.forEach(flavor => {
      if (flavor.rating >= 4) {
        liked.push(flavor.label);
      } else if (flavor.rating <= 2 && flavor.rating > 0) {
        disliked.push(flavor.label);
      } else if (flavor.rating === 3) {
        neutral.push(flavor.label);
      }
    });
    
    // 生成偏好描述
    let description = '';
    if (liked.length > 0) {
      description += `喜${liked.join('、')}`;
    }
    if (disliked.length > 0) {
      if (description) description += '，';
      description += `忌${disliked.join('、')}`;
    }
    if (neutral.length > 0 && liked.length === 0 && disliked.length === 0) {
      description = `对${neutral.join('、')}无明显偏好`;
    }
    if (!description) {
      description = '口味偏好未明确';
    }
    
    return {
      liked: liked,
      disliked: disliked,
      neutral: neutral,
      description: description
    };
  },

  // 分析荤素比例偏好
  analyzeMeatVegRatio(ratio) {
    let preference = '';
    let description = '';
    
    if (ratio <= 30) {
      preference = '爱吃素';
      description = '偏爱素食，注重清淡饮食';
    } else if (ratio >= 71) {
      preference = '爱吃荤';
      description = '偏爱荤食，喜欢肉类食物';
    } else {
      preference = '荤素均匀';
      description = '荤素搭配均衡，饮食结构合理';
    }
    
    return {
      ratio: ratio,
      preference: preference,
      description: description
    };
  },

  // 获取问题文本
  getQuestionText(questionId) {
    const questionMap = {
      1: "您通常说话的声音是怎样的？",
      2: "您通常感到疲乏吗？",
      3: "您通常容易出现哪种类型的疼痛？",
      4: "您对寒冷环境的耐受力如何？",
      5: "您的皮肤和面色通常是怎样的？",
      6: "您通常的体型是怎样的？",
      7: "您容易感到口干、口苦吗？",
      8: "您的情绪状态如何？",
      9: "您的睡眠质量如何？",
      10: "您通常会出现什么类型的过敏症状？"
    };
    return questionMap[questionId] || `问题${questionId}`;
  },

  // 计算体质分数
  calculateConstitutionScores(storage) {
    const scores = {
      平和: 0,
      气虚: 0,
      阳虚: 0,
      阴虚: 0,
      痰湿: 0,
      湿热: 0,
      血瘀: 0,
      气郁: 0,
      特禀: 0
    };

    // 体质评分规则
    const scoringRules = {
      1: { // 问题1：声音
        A: {气虚: 3},
        B: {痰湿: 3},
        C: {阴虚: 2},
        D: {平和: 3},
        E: {} // 均按0
      },
      2: { // 问题2：疲乏
        A: {平和: 3},
        B: {痰湿: 3},
        C: {气虚: 3},
        D: {阴虚: 3}
      },
      3: { // 问题3：疼痛
        A: {血瘀: 3},
        B: {阳虚: 3},
        C: {痰湿: 3},
        D: {气郁: 3},
        E: {} // 均按0
      },
      4: { // 问题4：寒冷耐受
        A: {阴虚: 3},
        B: {痰湿: 2},
        C: {平和: 3},
        D: {阳虚: 3}
      },
      5: { // 问题5：皮肤面色
        A: {气虚: 2},
        B: {湿热: 3},
        C: {血瘀: 3},
        D: {平和: 3}
      },
      6: { // 问题6：体型
        A: {阴虚: 2},
        B: {痰湿: 3},
        C: {平和: 3},
        D: {平和: 1}
      },
      7: { // 问题7：口干口苦
        A: {湿热: 3},
        B: {阴虚: 3},
        C: {痰湿: 3},
        D: {平和: 2}
      },
      8: { // 问题8：情绪状态
        A: {平和: 3},
        B: {气虚: 2},
        C: {气郁: 3},
        D: {湿热: 2}
      },
      9: { // 问题9：睡眠质量
        A: {痰湿: 3},
        B: {平和: 3},
        C: {阴虚: 2},
        D: {阳虚: 2}
      },
      10: { // 问题10：过敏症状
        A: {特禀: 3},
        B: {血瘀: 2},
        C: {特禀: 3},
        D: {平和: 2}
      }
    };

    // 遍历所有问卷页面的答案
    ['wenjuan3_1', 'wenjuan3_2', 'wenjuan3_3', 'wenjuan3_4', 'wenjuan3_5'].forEach(pageKey => {
      const pageData = storage[pageKey] || {};
      Object.keys(pageData).forEach(questionId => {
        const qId = parseInt(questionId);
        const answer = pageData[questionId];
        const answerValue = answer.value;
        
        if (scoringRules[qId] && scoringRules[qId][answerValue]) {
          const constitutionScores = scoringRules[qId][answerValue];
          Object.keys(constitutionScores).forEach(constitution => {
            scores[constitution] += constitutionScores[constitution];
          });
        }
      });
    });

    return scores;
  },

  // 生成体质建议
  generateConstitutionAdvice(scores) {
    // 找出得分最高的体质
    let maxScore = 0;
    let primaryConstitution = '平和';
    
    Object.keys(scores).forEach(constitution => {
      if (scores[constitution] > maxScore) {
        maxScore = scores[constitution];
        primaryConstitution = constitution;
      }
    });

    // 体质调理建议
    const adviceMap = {
      平和: {
        name: '平和质',
        emotion: '保持心态平和，适度运动，避免过度情绪波动',
        diet: '饮食均衡，五谷杂粮，少食辛辣刺激，适量饮水',
        lifestyle: '作息规律，早睡早起，适度锻炼，避免熬夜',
        exercise: '太极拳、八段锦、慢跑、游泳等温和运动'
      },
      气虚: {
        name: '气虚质',
        emotion: '保持乐观心态，避免过度劳累，适当休息放松',
        diet: '多食补气食物如人参、黄芪、山药、大枣，少食生冷',
        lifestyle: '充足睡眠，避免过度劳累，注意保暖',
        exercise: '轻柔运动如散步、太极拳，避免剧烈运动'
      },
      阳虚: {
        name: '阳虚质',
        emotion: '保持积极心态，多晒太阳，避免悲观情绪',
        diet: '温热食物为主，如羊肉、韭菜、生姜，忌生冷寒凉',
        lifestyle: '注意保暖，特别是腰腹部，避免贪凉',
        exercise: '适度有氧运动如慢跑、登山，增强体质'
      },
      阴虚: {
        name: '阴虚质',
        emotion: '心平气和，避免急躁，适当静心养性',
        diet: '滋阴润燥食物如银耳、百合、枸杞，少食辛辣',
        lifestyle: '充足睡眠，避免熬夜，保持环境湿润',
        exercise: '柔和运动如瑜伽、太极，避免大汗淋漓'
      },
      痰湿: {
        name: '痰湿质',
        emotion: '保持乐观开朗，多与人交流，避免久坐不动',
        diet: '清淡饮食，多食薏米、冬瓜、海带，少食肥甘厚味',
        lifestyle: '保持环境干燥，避免潮湿，适度运动排湿',
        exercise: '有氧运动如快走、游泳、健身操，促进代谢'
      },
      湿热: {
        name: '湿热质',
        emotion: '保持心情舒畅，避免急躁易怒，适当放松',
        diet: '清热利湿食物如绿豆、苦瓜、茯苓，忌辛辣油腻',
        lifestyle: '保持环境通风，避免湿热环境，勤洗澡',
        exercise: '中等强度运动如跑步、球类，促进排汗'
      },
      血瘀: {
        name: '血瘀质',
        emotion: '保持心情愉快，避免抑郁，多参加集体活动',
        diet: '活血化瘀食物如山楂、红花、黑豆，少食寒凉',
        lifestyle: '避免久坐久卧，保持血液循环畅通',
        exercise: '舞蹈、武术、球类等活跃运动，促进血液循环'
      },
      气郁: {
        name: '气郁质',
        emotion: '调畅情志，多与朋友交流，培养兴趣爱好',
        diet: '疏肝理气食物如玫瑰花、柠檬、橘皮，少食油腻',
        lifestyle: '保持心情舒畅，多听音乐，培养爱好',
        exercise: '户外运动如登山、旅游，舒缓身心'
      },
      特禀: {
        name: '特禀质',
        emotion: '保持心态平和，避免过敏原，增强自信心',
        diet: '避免过敏食物，多食益气固表食物如蜂蜜、大枣',
        lifestyle: '避免接触过敏原，保持环境清洁，增强体质',
        exercise: '温和运动如散步、太极，避免过度运动'
      }
    };

    return {
      primaryConstitution: primaryConstitution,
      constitutionName: adviceMap[primaryConstitution].name,
      maxScore: maxScore,
      advice: adviceMap[primaryConstitution]
    };
  }
});