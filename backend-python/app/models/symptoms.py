from dataclasses import dataclass
from typing import List, Dict, Optional, Set
from enum import Enum


class UrgencyLevel(Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    EMERGENCY = "emergency"


@dataclass
class Symptom:
    name: str
    keywords: List[str]
    departments: List[str]
    urgency: UrgencyLevel
    related_symptoms: List[str]
    description: str = ""


SYMPTOM_DATABASE: Dict[str, Symptom] = {
    "发热": Symptom(
        name="发热",
        keywords=["发热", "发烧", "体温高", "高温", "hot", "fever", "temperature"],
        departments=["内科", "感染科", "急诊科"],
        urgency=UrgencyLevel.MEDIUM,
        related_symptoms=["咳嗽", "头痛", "乏力", "肌肉酸痛"],
        description="体温升高，可能伴有寒战、出汗等症状"
    ),
    "咳嗽": Symptom(
        name="咳嗽",
        keywords=["咳嗽", "干咳", "咳痰", "cough", "咳"],
        departments=["呼吸内科", "内科", "耳鼻喉科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["发热", "咳痰", "胸闷", "呼吸困难"],
        description="呼吸道受到刺激时的防御反射"
    ),
    "头痛": Symptom(
        name="头痛",
        keywords=["头痛", "头疼", "headache", "偏头痛", "头晕"],
        departments=["神经内科", "内科", "疼痛科"],
        urgency=UrgencyLevel.MEDIUM,
        related_symptoms=["发热", "恶心", "呕吐", "视力模糊"],
        description="头部疼痛的不适感"
    ),
    "腹痛": Symptom(
        name="腹痛",
        keywords=["腹痛", "肚子痛", "胃痛", "abdominal pain", "stomachache"],
        departments=["消化内科", "普通外科", "急诊科"],
        urgency=UrgencyLevel.HIGH,
        related_symptoms=["恶心", "呕吐", "腹泻", "便秘"],
        description="腹部区域的疼痛不适感"
    ),
    "腹泻": Symptom(
        name="腹泻",
        keywords=["腹泻", "拉肚子", "拉稀", "diarrhea"],
        departments=["消化内科", "感染科", "急诊科"],
        urgency=UrgencyLevel.MEDIUM,
        related_symptoms=["腹痛", "恶心", "呕吐", "发热"],
        description="排便次数增多，粪便稀薄"
    ),
    "恶心": Symptom(
        name="恶心",
        keywords=["恶心", "想吐", "反胃", "nausea", "干呕"],
        departments=["消化内科", "神经内科", "急诊科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["呕吐", "腹痛", "头痛", "头晕"],
        description="胃部不适，有呕吐的感觉"
    ),
    "胸闷": Symptom(
        name="胸闷",
        keywords=["胸闷", "胸口闷", "胸部不适", "chest tightness"],
        departments=["心内科", "呼吸内科", "急诊科"],
        urgency=UrgencyLevel.HIGH,
        related_symptoms=["胸痛", "呼吸困难", "心悸", "乏力"],
        description="胸部有压迫感或呼吸不畅"
    ),
    "胸痛": Symptom(
        name="胸痛",
        keywords=["胸痛", "胸口痛", "心脏痛", "chest pain"],
        departments=["心内科", "急诊科", "胸外科"],
        urgency=UrgencyLevel.EMERGENCY,
        related_symptoms=["胸闷", "呼吸困难", "心悸", "出汗", "放射痛"],
        description="胸部疼痛，可能是心脏问题的信号"
    ),
    "呼吸困难": Symptom(
        name="呼吸困难",
        keywords=["呼吸困难", "气喘", "气短", "呼吸急促", "shortness of breath", "喘"],
        departments=["呼吸内科", "急诊科", "心内科"],
        urgency=UrgencyLevel.HIGH,
        related_symptoms=["胸闷", "胸痛", "咳嗽", "发绀"],
        description="呼吸费力或感觉空气不足"
    ),
    "头晕": Symptom(
        name="头晕",
        keywords=["头晕", "眩晕", "头昏", "dizziness", "vertigo"],
        departments=["神经内科", "耳鼻喉科", "心内科"],
        urgency=UrgencyLevel.MEDIUM,
        related_symptoms=["头痛", "恶心", "呕吐", "平衡障碍"],
        description="头部有昏眩或旋转感"
    ),
    "乏力": Symptom(
        name="乏力",
        keywords=["乏力", "疲劳", "疲倦", "无力", "tired", "fatigue", "疲惫"],
        departments=["内科", "全科医学科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["发热", "头晕", "食欲减退", "体重下降"],
        description="身体疲倦，缺乏力气"
    ),
    "失眠": Symptom(
        name="失眠",
        keywords=["失眠", "睡不着", "睡眠不好", "insomnia", "睡眠障碍"],
        departments=["神经内科", "精神科", "心理科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["头痛", "乏力", "焦虑", "抑郁"],
        description="难以入睡或睡眠质量差"
    ),
    "关节疼痛": Symptom(
        name="关节疼痛",
        keywords=["关节疼痛", "关节痛", "arthritis", "关节肿胀", "关节僵硬"],
        departments=["骨科", "风湿免疫科", "疼痛科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["关节肿胀", "活动受限", "晨僵", "肌肉疼痛"],
        description="关节部位的疼痛或不适"
    ),
    "皮疹": Symptom(
        name="皮疹",
        keywords=["皮疹", "皮肤红疹", "skin rash", "红点", "红斑"],
        departments=["皮肤科", "感染科", "过敏科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["瘙痒", "疼痛", "脱屑", "水疱"],
        description="皮肤出现异常的斑点或疹子"
    ),
    "过敏": Symptom(
        name="过敏",
        keywords=["过敏", "allergy", "过敏反应", "皮肤过敏", "食物过敏"],
        departments=["皮肤科", "过敏科", "呼吸内科"],
        urgency=UrgencyLevel.MEDIUM,
        related_symptoms=["皮疹", "瘙痒", "鼻塞", "打喷嚏", "喘息"],
        description="免疫系统对某些物质过度反应"
    ),
    "咽喉痛": Symptom(
        name="咽喉痛",
        keywords=["咽喉痛", "喉咙痛", "嗓子痛", "sore throat", "咽喉不适"],
        departments=["耳鼻喉科", "呼吸内科", "感染科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["发热", "咳嗽", "声音嘶哑", "吞咽困难"],
        description="咽喉部位的疼痛或不适"
    ),
    "鼻塞": Symptom(
        name="鼻塞",
        keywords=["鼻塞", "鼻子不通", "鼻塞不通", "nasal congestion", "流鼻涕"],
        departments=["耳鼻喉科", "呼吸内科", "过敏科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["流涕", "打喷嚏", "咳嗽", "头痛"],
        description="鼻腔阻塞，呼吸不畅"
    ),
    "流涕": Symptom(
        name="流涕",
        keywords=["流涕", "流鼻涕", "runny nose", "鼻子流水"],
        departments=["耳鼻喉科", "呼吸内科", "过敏科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["鼻塞", "打喷嚏", "咳嗽", "咽喉痛"],
        description="鼻腔分泌物增多"
    ),
    "呕吐": Symptom(
        name="呕吐",
        keywords=["呕吐", "吐", "vomit", "恶心呕吐", "反胃"],
        departments=["消化内科", "神经内科", "急诊科"],
        urgency=UrgencyLevel.MEDIUM,
        related_symptoms=["恶心", "腹痛", "腹泻", "发热"],
        description="胃内容物经口排出"
    ),
    "胃痛": Symptom(
        name="胃痛",
        keywords=["胃痛", "胃部不适", "胃不舒服", "stomach pain", "胃脘痛"],
        departments=["消化内科", "普通外科"],
        urgency=UrgencyLevel.MEDIUM,
        related_symptoms=["恶心", "呕吐", "反酸", "嗳气"],
        description="上腹部疼痛或不适"
    ),
    "背痛": Symptom(
        name="背痛",
        keywords=["背痛", "背部疼痛", "腰背痛", "back pain", "腰部疼痛"],
        departments=["骨科", "康复科", "疼痛科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["腰痛", "活动受限", "下肢放射痛", "肌肉紧张"],
        description="背部区域的疼痛或不适"
    ),
    "肌肉酸痛": Symptom(
        name="肌肉酸痛",
        keywords=["肌肉酸痛", "肌肉痛", "肌肉疼痛", "muscle ache", "肌痛"],
        departments=["内科", "全科医学科", "康复科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["乏力", "发热", "关节疼痛", "运动受限"],
        description="肌肉部位的酸痛感"
    ),
    "视力模糊": Symptom(
        name="视力模糊",
        keywords=["视力模糊", "视物模糊", "眼睛模糊", "blurred vision", "看不清"],
        departments=["眼科", "神经内科"],
        urgency=UrgencyLevel.MEDIUM,
        related_symptoms=["头痛", "眼痛", "眼睛干涩", "畏光"],
        description="视力下降或视物不清"
    ),
    "耳鸣": Symptom(
        name="耳鸣",
        keywords=["耳鸣", "耳朵响", "tinnitus", "耳朵嗡嗡响"],
        departments=["耳鼻喉科", "神经内科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["听力下降", "头晕", "耳痛", "眩晕"],
        description="耳内有异常声音的感觉"
    ),
    "心悸": Symptom(
        name="心悸",
        keywords=["心悸", "心跳快", "心慌", "palpitation", "心跳加速"],
        departments=["心内科", "急诊科"],
        urgency=UrgencyLevel.MEDIUM,
        related_symptoms=["胸闷", "胸痛", "气短", "头晕"],
        description="自觉心跳加快或不规律"
    ),
    "焦虑": Symptom(
        name="焦虑",
        keywords=["焦虑", "anxiety", "紧张", "不安", "焦虑不安"],
        departments=["精神科", "心理科", "神经内科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["失眠", "心悸", "多汗", "注意力不集中"],
        description="过度担心或不安的情绪状态"
    ),
    "抑郁": Symptom(
        name="抑郁",
        keywords=["抑郁", "depression", "情绪低落", "心情不好", "忧郁"],
        departments=["精神科", "心理科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["失眠", "食欲减退", "乏力", "兴趣减退"],
        description="持续的情绪低落和兴趣丧失"
    ),
    "食欲减退": Symptom(
        name="食欲减退",
        keywords=["食欲减退", "食欲不振", "不想吃饭", "loss of appetite", "没胃口"],
        departments=["消化内科", "全科医学科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["乏力", "体重下降", "恶心", "腹胀"],
        description="食欲下降或消失"
    ),
    "体重下降": Symptom(
        name="体重下降",
        keywords=["体重下降", "消瘦", "体重减轻", "weight loss", "瘦了"],
        departments=["内科", "全科医学科", "内分泌科"],
        urgency=UrgencyLevel.MEDIUM,
        related_symptoms=["食欲减退", "乏力", "发热", "多饮多尿"],
        description="不明原因的体重减轻"
    ),
    "便秘": Symptom(
        name="便秘",
        keywords=["便秘", "排便困难", "便秘", "constipation", "大便干燥"],
        departments=["消化内科", "普通外科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["腹胀", "腹痛", "食欲减退", "肛裂"],
        description="排便次数减少或排便困难"
    ),
    "腹胀": Symptom(
        name="腹胀",
        keywords=["腹胀", "肚子胀", "腹部胀气", "bloating", "胀气"],
        departments=["消化内科", "普通外科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["腹痛", "嗳气", "恶心", "食欲减退"],
        description="腹部有胀满感"
    ),
    "反酸": Symptom(
        name="反酸",
        keywords=["反酸", "烧心", "胃灼热", "heartburn", "胃酸倒流"],
        departments=["消化内科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["胃痛", "腹胀", "嗳气", "吞咽困难"],
        description="胃酸反流至食管引起的不适"
    ),
    "嗳气": Symptom(
        name="嗳气",
        keywords=["嗳气", "打嗝", "belching", "打饱嗝", "嗝"],
        departments=["消化内科"],
        urgency=UrgencyLevel.LOW,
        related_symptoms=["腹胀", "反酸", "胃痛", "恶心"],
        description="胃内气体经口排出"
    ),
}


URGENCY_SCORE: Dict[UrgencyLevel, int] = {
    UrgencyLevel.LOW: 1,
    UrgencyLevel.MEDIUM: 2,
    UrgencyLevel.HIGH: 3,
    UrgencyLevel.EMERGENCY: 4,
}


EMERGENCY_SYMPTOMS: Set[str] = {
    "胸痛", "呼吸困难", "严重腹痛", "严重头痛", "意识障碍", "抽搐",
    "大量出血", "严重外伤", "严重过敏反应", "呼吸困难", "意识丧失",
    "急性胸痛", "严重呼吸困难", "中风症状", "严重创伤", "休克"
}


DEPARTMENT_SYMPTOM_MAP: Dict[str, List[str]] = {
    "心内科": ["胸痛", "胸闷", "心悸", "呼吸困难", "乏力", "头晕", "水肿"],
    "呼吸内科": ["咳嗽", "咳痰", "胸闷", "呼吸困难", "发热", "咯血", "胸痛"],
    "消化内科": ["腹痛", "腹泻", "便秘", "恶心", "呕吐", "腹胀", "反酸", "嗳气", "食欲减退", "体重下降"],
    "神经内科": ["头痛", "头晕", "眩晕", "肢体麻木", "肢体无力", "言语不清", "意识障碍", "抽搐", "记忆力下降", "失眠"],
    "内分泌科": ["多饮", "多尿", "体重下降", "怕热", "怕冷", "心慌", "手抖", "月经紊乱"],
    "骨科": ["关节疼痛", "腰痛", "背痛", "骨折", "运动损伤", "关节肿胀", "活动受限"],
    "皮肤科": ["皮疹", "瘙痒", "皮肤过敏", "脱发", "痤疮", "湿疹", "荨麻疹"],
    "耳鼻喉科": ["鼻塞", "流涕", "打喷嚏", "咽喉痛", "耳鸣", "耳聋", "眩晕", "鼻出血"],
    "眼科": ["视力模糊", "眼痛", "眼红", "眼痒", "分泌物增多", "视物重影"],
    "精神科": ["焦虑", "抑郁", "失眠", "情绪不稳定", "幻觉", "妄想"],
    "急诊科": ["胸痛", "呼吸困难", "严重腹痛", "严重创伤", "意识障碍", "抽搐", "大量出血", "严重过敏", "中风症状"],
    "感染科": ["发热", "皮疹", "腹泻", "淋巴结肿大", "黄疸", "不明原因发热"],
    "风湿免疫科": ["关节疼痛", "关节肿胀", "皮疹", "发热", "乏力", "口干眼干"],
    "全科医学科": ["乏力", "食欲减退", "体重下降", "睡眠障碍", "全身不适"],
}
