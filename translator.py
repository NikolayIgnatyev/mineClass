import json
from googletrans import Translator

def process_json_file_googletrans(input_file, output_file):
    """
    Версия с использованием библиотеки googletrans
    """
    translator = Translator()
    
    try:
        # Читаем входной JSON файл
        with open(input_file, 'r', encoding='utf-8-sig') as f:
            data = json.load(f)
        
        print(f"Прочитано {len(data['values'])} элементов")
        
        items = []
        
        for i, item_id in enumerate(data['values']):
            print(f"Обработка {i+1}/{len(data['values'])}: {item_id}")
            
            # Преобразуем ID в читаемый формат
            name = item_id.replace('minecraft:', '').replace('_', ' ')
            
            # Переводим
            try:
                translated = translator.translate(name, src='en', dest='ru').text
                translated = translated.capitalize()
            except:
                translated = name.capitalize()
            
            items.append({
                "id": item_id,
                "ru": translated
            })
        
        # Сохраняем результат
        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump({"items": items}, f, ensure_ascii=False, indent=2)
        
        print(f"Готово! Результат в {output_file}")
        
    except Exception as e:
        print(f"Ошибка: {e}")

# Использование
if __name__ == "__main__":
    process_json_file_googletrans("minecraft-items.json", "output.json")