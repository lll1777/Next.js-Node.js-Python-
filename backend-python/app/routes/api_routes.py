from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from typing import Optional

from app.services.triage_service import triage_service
from app.services.medicine_recommendation_service import medicine_recommendation_service
from app.services.medical_record_service import medical_record_service
from app.config import settings

api_bp = Blueprint('api', __name__)


def success_response(data=None, message="操作成功", **kwargs):
    response = {
        "success": True,
        "message": message,
    }
    if data is not None:
        response["data"] = data
    response.update(kwargs)
    return jsonify(response)


def error_response(message="操作失败", status_code=400, errors=None):
    response = {
        "success": False,
        "message": message,
    }
    if errors:
        response["errors"] = errors
    return jsonify(response), status_code


@api_bp.route('/health', methods=['GET'])
def health_check():
    return success_response({
        "status": "healthy",
        "service": "Medical AI Service",
        "version": "1.0.0"
    })


@api_bp.route('/triage/analyze', methods=['POST'])
def analyze_triage():
    try:
        data = request.get_json()
        
        if not data:
            return error_response("请提供症状信息", 400)
        
        symptoms = data.get('symptoms', [])
        duration = data.get('duration')
        severity = data.get('severity')
        patient_age = data.get('patient_age')
        patient_gender = data.get('patient_gender')
        
        if not symptoms or len(symptoms) == 0:
            return error_response("请至少提供一个症状", 400)
        
        result = triage_service.analyze(
            symptoms=symptoms,
            duration=duration,
            severity=severity,
            patient_age=patient_age,
            patient_gender=patient_gender
        )
        
        result_dict = {
            "department": result.department,
            "urgency": result.urgency,
            "urgency_score": result.urgency_score,
            "recommended_departments": result.recommended_departments,
            "recommended_doctors": result.recommended_doctors,
            "confidence": result.confidence,
            "analysis_summary": result.analysis_summary,
            "key_symptoms": result.key_symptoms,
        }
        
        if result.warning_message:
            result_dict["warning_message"] = result.warning_message
        
        return success_response(result_dict, "分诊分析完成")
    
    except Exception as e:
        return error_response(f"分诊分析失败: {str(e)}", 500)


@api_bp.route('/triage/quick', methods=['POST'])
def quick_triage():
    try:
        data = request.get_json()
        
        if not data or 'symptom_text' not in data:
            return error_response("请提供症状描述", 400)
        
        symptom_text = data.get('symptom_text', '')
        
        if not symptom_text.strip():
            return error_response("症状描述不能为空", 400)
        
        result = triage_service.quick_triage(symptom_text)
        
        return success_response({
            "department": result.department,
            "urgency": result.urgency,
            "confidence": result.confidence,
            "analysis_summary": result.analysis_summary,
            "key_symptoms": result.key_symptoms,
        }, "快速分诊完成")
    
    except Exception as e:
        return error_response(f"快速分诊失败: {str(e)}", 500)


@api_bp.route('/medicine/recommend', methods=['POST'])
def recommend_medicine():
    try:
        data = request.get_json()
        
        if not data:
            return error_response("请提供诊断和症状信息", 400)
        
        diagnosis = data.get('diagnosis', '')
        symptoms = data.get('symptoms', [])
        patient_age = data.get('patient_age')
        patient_gender = data.get('patient_gender')
        allergies = data.get('allergies', [])
        
        if not diagnosis and not symptoms:
            return error_response("请提供诊断或症状信息", 400)
        
        result = medicine_recommendation_service.recommend(
            diagnosis=diagnosis,
            symptoms=symptoms,
            patient_age=patient_age,
            patient_gender=patient_gender,
            allergies=allergies
        )
        
        recommendations_data = []
        for med in result.recommendations:
            recommendations_data.append({
                "id": med.id,
                "name": med.name,
                "generic_name": med.generic_name,
                "category": med.category,
                "form": med.form,
                "strength": med.strength,
                "manufacturer": med.manufacturer,
                "prescription_required": med.prescription_required,
                "price": med.price,
                "indications": med.indications,
                "contraindications": med.contraindications,
                "side_effects": med.side_effects,
                "interactions": med.interactions,
                "dosage_instructions": med.dosage_instructions,
                "warnings": med.warnings,
                "image_url": med.image_url,
                "recommendation_score": med.score,
            })
        
        return success_response({
            "recommendations": recommendations_data,
            "diagnosis": result.diagnosis,
            "symptoms": result.symptoms,
            "total_count": result.total_count,
            "warnings": result.warnings,
            "notes": result.notes,
        }, "药品推荐完成")
    
    except Exception as e:
        return error_response(f"药品推荐失败: {str(e)}", 500)


@api_bp.route('/medicine/search', methods=['GET'])
def search_medicine():
    try:
        keyword = request.args.get('keyword', '')
        category = request.args.get('category')
        prescription_only = request.args.get('prescription_only', 'false').lower() == 'true'
        
        if not keyword:
            return error_response("请提供搜索关键词", 400)
        
        medicines = medicine_recommendation_service.search_medicines(
            keyword=keyword,
            category=category,
            prescription_only=prescription_only
        )
        
        medicines_data = []
        for med in medicines:
            medicines_data.append({
                "id": med.id,
                "name": med.name,
                "generic_name": med.generic_name,
                "category": med.category,
                "form": med.form,
                "strength": med.strength,
                "manufacturer": med.manufacturer,
                "prescription_required": med.prescription_required,
                "price": med.price,
                "indications": med.indications,
                "image_url": med.image_url,
            })
        
        return success_response({
            "medicines": medicines_data,
            "keyword": keyword,
            "total_count": len(medicines_data),
        }, "搜索完成")
    
    except Exception as e:
        return error_response(f"药品搜索失败: {str(e)}", 500)


@api_bp.route('/medicine/<medicine_id>', methods=['GET'])
def get_medicine_detail(medicine_id):
    try:
        medicine = medicine_recommendation_service.get_medicine_info(medicine_id)
        
        if not medicine:
            return error_response("药品不存在", 404)
        
        medicine_data = {
            "id": medicine.id,
            "name": medicine.name,
            "generic_name": medicine.generic_name,
            "category": medicine.category,
            "form": medicine.form,
            "strength": medicine.strength,
            "manufacturer": medicine.manufacturer,
            "prescription_required": medicine.prescription_required,
            "price": medicine.price,
            "indications": medicine.indications,
            "contraindications": medicine.contraindications,
            "side_effects": medicine.side_effects,
            "interactions": medicine.interactions,
            "dosage_instructions": medicine.dosage_instructions,
            "warnings": medicine.warnings,
            "image_url": medicine.image_url,
        }
        
        return success_response(medicine_data, "获取药品详情成功")
    
    except Exception as e:
        return error_response(f"获取药品详情失败: {str(e)}", 500)


@api_bp.route('/medical-records/extract', methods=['POST'])
def extract_medical_record():
    try:
        data = request.get_json()
        
        if not data:
            return error_response("请提供病历文本", 400)
        
        text = data.get('text', '')
        fields = data.get('fields')
        
        if not text.strip():
            return error_response("病历文本不能为空", 400)
        
        if fields:
            result = medical_record_service.quick_extract(text, fields)
            return success_response({
                "extracted_fields": result,
                "raw_text": text,
            }, "字段提取完成")
        
        result = medical_record_service.extract(text)
        
        if not result.success:
            return error_response(result.message, 400)
        
        structured = result.structured_data
        
        result_dict = {
            "patient_info": structured.patient_info,
            "chief_complaint": structured.chief_complaint,
            "present_illness": structured.present_illness,
            "past_history": structured.past_history,
            "personal_history": structured.personal_history,
            "family_history": structured.family_history,
            "physical_examination": structured.physical_examination,
            "diagnosis": structured.diagnosis,
            "treatment_plan": structured.treatment_plan,
            "medications": structured.medications,
            "follow_up": structured.follow_up,
            "raw_text": structured.raw_text,
        }
        
        if result.warnings:
            result_dict["warnings"] = result.warnings
        
        return success_response(result_dict, "病历结构化提取完成")
    
    except Exception as e:
        return error_response(f"病历提取失败: {str(e)}", 500)


@api_bp.route('/medical-records/quick-extract', methods=['POST'])
def quick_extract_medical_record():
    try:
        data = request.get_json()
        
        if not data or 'text' not in data:
            return error_response("请提供病历文本", 400)
        
        text = data.get('text', '')
        fields = data.get('fields', [
            'patient_info', 'chief_complaint', 'diagnosis', 'medications'
        ])
        
        if not text.strip():
            return error_response("病历文本不能为空", 400)
        
        result = medical_record_service.quick_extract(text, fields)
        
        return success_response({
            "extracted_fields": result,
            "fields_requested": fields,
            "raw_text": text,
        }, "快速提取完成")
    
    except Exception as e:
        return error_response(f"快速提取失败: {str(e)}", 500)
