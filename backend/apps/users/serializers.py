from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth.models import User

class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    email = serializers.EmailField(required=True)

    class Meta:
        model = User
        fields = ('username', 'email', 'password')

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data['email'],
            password=validated_data['password']
        )
        return user

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        
        # The default implementation returns {'refresh': '...', 'access': '...'}
        # We need to restructure it to match our RegisterView response:
        # {
        #   'user': { ... },
        #   'tokens': { 'access': '...', 'refresh': '...' }
        # }
        
        return {
            'user': {
                'username': self.user.username,
                'email': self.user.email,
            },
            'tokens': {
                'access': data['access'],
                'refresh': data['refresh'],
            }
        }

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email')
